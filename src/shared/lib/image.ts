import type { SupabaseClient } from '@supabase/supabase-js';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';

import type { Database } from '@/shared/supabase/database.types';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_IMAGE_EDGE = 1080;
export const AVATAR_BUCKET = 'avatars';
export const POST_PHOTO_BUCKET = 'post-photos';
const AVATAR_URL_TTL_SECONDS = 300;
const POST_PHOTO_URL_TTL_SECONDS = 60 * 60;

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export type LocalImage = {
  uri: string;
  mimeType?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
  width?: number | null;
  height?: number | null;
};

export type ImageValidation = { ok: true } | { ok: false; reason: 'type' | 'size' };

function inferMimeType(asset: LocalImage): string | null {
  if (asset.mimeType) return asset.mimeType.toLowerCase();
  const name = (asset.fileName ?? asset.uri).toLowerCase();
  if (name.endsWith('.jpg') || name.endsWith('.jpeg')) return 'image/jpeg';
  if (name.endsWith('.png')) return 'image/png';
  if (name.endsWith('.webp')) return 'image/webp';
  return null;
}

export function validateImage(asset: LocalImage): ImageValidation {
  const mime = inferMimeType(asset);
  if (!mime || !(ALLOWED_IMAGE_TYPES as readonly string[]).includes(mime)) {
    return { ok: false, reason: 'type' };
  }
  if (asset.fileSize && asset.fileSize > MAX_IMAGE_BYTES) {
    return { ok: false, reason: 'size' };
  }
  return { ok: true };
}

async function prepareOnWeb(uri: string): Promise<LocalImage> {
  const response = await fetch(uri);
  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);

  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('image_decode_failed'));
      element.src = objectUrl;
    });

    const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(image.width, image.height));
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext('2d');
    if (!context) throw new Error('canvas_unavailable');
    context.fillStyle = '#1F2937';
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);

    // Re-encoding through canvas drops EXIF (including GPS) by design.
    const resized = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => (result ? resolve(result) : reject(new Error('image_encode_failed'))),
        'image/jpeg',
        0.82,
      );
    });

    return {
      uri: URL.createObjectURL(resized),
      mimeType: 'image/jpeg',
      fileName: 'avatar.jpg',
      fileSize: resized.size,
      width,
      height,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function prepareOnNative(asset: LocalImage): Promise<LocalImage> {
  const maxEdge = Math.max(asset.width ?? 0, asset.height ?? 0);
  const context = ImageManipulator.manipulate(asset.uri);

  if (maxEdge > MAX_IMAGE_EDGE) {
    if ((asset.width ?? 0) >= (asset.height ?? 0)) {
      context.resize({ width: MAX_IMAGE_EDGE });
    } else {
      context.resize({ height: MAX_IMAGE_EDGE });
    }
  }

  const image = await context.renderAsync();
  const result = await image.saveAsync({ compress: 0.82, format: SaveFormat.JPEG });

  return {
    uri: result.uri,
    mimeType: 'image/jpeg',
    fileName: 'avatar.jpg',
    width: result.width,
    height: result.height,
  };
}

/**
 * Mengecilkan sisi terpanjang ke 1080 px, mengompres, dan menulis ulang file
 * sehingga metadata EXIF/GPS tidak ikut terunggah.
 */
export async function prepareImage(asset: LocalImage): Promise<LocalImage> {
  return Platform.OS === 'web' ? prepareOnWeb(asset.uri) : prepareOnNative(asset);
}

export async function uploadAvatar(
  client: SupabaseClient<Database>,
  userId: string,
  asset: LocalImage,
): Promise<{ path: string; signedUrl: string | null }> {
  const validation = validateImage(asset);
  if (!validation.ok) throw new Error(`invalid_image_${validation.reason}`);

  const prepared = await prepareImage(asset);
  const path = `${userId}/avatar.jpg`;
  const bytes = await fetch(prepared.uri).then((response) => response.arrayBuffer());

  const { error } = await client.storage.from(AVATAR_BUCKET).upload(path, bytes, {
    contentType: 'image/jpeg',
    cacheControl: String(AVATAR_URL_TTL_SECONDS),
    upsert: true,
  });
  if (error) throw error;

  const { data } = await client.storage
    .from(AVATAR_BUCKET)
    .createSignedUrl(path, AVATAR_URL_TTL_SECONDS);
  return { path, signedUrl: data?.signedUrl ?? null };
}

export async function resolveAvatarUrl(
  client: SupabaseClient<Database>,
  storedPath: string | null | undefined,
): Promise<string | null> {
  if (!storedPath) return null;
  if (/^https?:\/\//.test(storedPath)) return storedPath;

  const { data } = await client.storage
    .from(AVATAR_BUCKET)
    .createSignedUrl(storedPath, AVATAR_URL_TTL_SECONDS);
  return data?.signedUrl ?? null;
}

export async function removeAvatarFiles(
  client: SupabaseClient<Database>,
  userId: string,
): Promise<void> {
  const { data } = await client.storage.from(AVATAR_BUCKET).list(userId, { limit: 100 });
  if (!data?.length) return;
  await client.storage.from(AVATAR_BUCKET).remove(data.map((item) => `${userId}/${item.name}`));
}

/**
 * Mengunggah foto post yang sudah dikecilkan dan dibersihkan dari EXIF.
 * Path selalu berada di folder milik pengguna, sesuai policy storage.
 */
export async function uploadPreparedPostPhoto(
  client: SupabaseClient<Database>,
  userId: string,
  prepared: LocalImage,
): Promise<string> {
  const suffix = Math.random().toString(36).slice(2, 10);
  const path = `${userId}/post-${Date.now()}-${suffix}.jpg`;
  const bytes = await fetch(prepared.uri).then((response) => response.arrayBuffer());

  const { error } = await client.storage.from(POST_PHOTO_BUCKET).upload(path, bytes, {
    contentType: 'image/jpeg',
    cacheControl: String(POST_PHOTO_URL_TTL_SECONDS),
    upsert: false,
  });
  if (error) throw error;

  return path;
}

export async function uploadPostPhoto(
  client: SupabaseClient<Database>,
  userId: string,
  asset: LocalImage,
): Promise<{ path: string; prepared: LocalImage }> {
  const validation = validateImage(asset);
  if (!validation.ok) throw new Error(`invalid_image_${validation.reason}`);

  const prepared = await prepareImage(asset);
  const path = await uploadPreparedPostPhoto(client, userId, prepared);
  return { path, prepared };
}

export async function resolvePostPhotoUrl(
  client: SupabaseClient<Database>,
  storedPath: string | null | undefined,
): Promise<string | null> {
  if (!storedPath) return null;
  if (/^https?:\/\//.test(storedPath)) return storedPath;

  const { data } = await client.storage
    .from(POST_PHOTO_BUCKET)
    .createSignedUrl(storedPath, POST_PHOTO_URL_TTL_SECONDS);
  return data?.signedUrl ?? null;
}

export async function removePostPhoto(
  client: SupabaseClient<Database>,
  storedPath: string | null | undefined,
): Promise<void> {
  if (!storedPath) return;
  await client.storage.from(POST_PHOTO_BUCKET).remove([storedPath]);
}
