import { removePostPhoto } from '@/shared/lib/image';
import { supabase } from '@/shared/supabase/client';
import type {
  CreatePostInput,
  FeedAuthor,
  FeedComment,
  FeedPage,
  FeedPost,
  ReportReason,
  ReportTargetType,
} from '../types';
import { parseFeedSummary, parseVisibility } from './feed';

function toError(error: unknown): Error {
  if (error instanceof Error) return error;
  if (typeof error === 'string') return new Error(error);
  return new Error('network_error');
}

function optionalText(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function optionalNumber(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function mapAuthor(row: {
  author_id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  author_level?: number | null;
  author_title?: string | null;
  author_frame_key?: string | null;
  author_squat_tier?: string | null;
  author_bench_tier?: string | null;
  author_deadlift_tier?: string | null;
}): FeedAuthor | null {
  if (!row.username) return null;

  return {
    userId: row.author_id,
    username: row.username,
    displayName: optionalText(row.display_name),
    avatarPath: optionalText(row.avatar_url),
    level: optionalNumber(row.author_level),
    title: optionalText(row.author_title),
    frameKey: optionalText(row.author_frame_key),
    squatTier: optionalText(row.author_squat_tier),
    benchTier: optionalText(row.author_bench_tier),
    deadliftTier: optionalText(row.author_deadlift_tier),
  };
}

export async function listFeed(options: {
  limit?: number;
  before?: string | null;
  beforeId?: string | null;
  authorId?: string | null;
} = {}): Promise<{ page: FeedPage; error: Error | null }> {
  const empty: FeedPage = { posts: [], nextCursor: null };
  if (!supabase) return { page: empty, error: new Error('not_configured') };

  try {
    const { data, error } = await supabase.rpc('list_feed', {
      p_limit: options.limit ?? 20,
      p_before: options.before ?? undefined,
      p_before_id: options.beforeId ?? undefined,
      p_author_id: options.authorId ?? undefined,
    });
    if (error) return { page: empty, error: new Error(error.message) };

    const posts: FeedPost[] = [];
    for (const row of data ?? []) {
      const author = mapAuthor(row);
      const visibility = parseVisibility(row.visibility);
      if (!author || !visibility) continue;

      posts.push({
        id: row.post_id,
        author,
        caption: row.caption ?? '',
        photoPath: optionalText(row.photo_path),
        visibility,
        summary: parseFeedSummary(row.summary),
        createdAt: row.created_at,
        reactionCount: Math.max(0, row.reaction_count ?? 0),
        commentCount: Math.max(0, row.comment_count ?? 0),
        reacted: Boolean(row.reacted),
        mine: Boolean(row.mine),
      });
    }

    const limit = options.limit ?? 20;
    const last = posts.at(-1);
    return {
      page: {
        posts,
        // Halaman penuh berarti mungkin masih ada halaman berikutnya.
        nextCursor: posts.length === limit && last ? { createdAt: last.createdAt, id: last.id } : null,
      },
      error: null,
    };
  } catch (error) {
    return { page: empty, error: toError(error) };
  }
}

export async function listPostComments(
  postId: string,
  limit = 50,
): Promise<{ comments: FeedComment[]; error: Error | null }> {
  if (!supabase) return { comments: [], error: new Error('not_configured') };

  try {
    const { data, error } = await supabase.rpc('list_post_comments', {
      p_post_id: postId,
      p_limit: limit,
    });
    if (error) return { comments: [], error: new Error(error.message) };

    const comments: FeedComment[] = [];
    for (const row of data ?? []) {
      const author = mapAuthor({
        author_id: row.author_id,
        username: row.username,
        display_name: row.display_name,
        avatar_url: row.avatar_url,
        author_level: row.author_level,
      });
      if (!author) continue;

      comments.push({
        id: row.comment_id,
        author,
        body: row.body,
        createdAt: row.created_at,
        mine: Boolean(row.mine),
      });
    }

    return { comments, error: null };
  } catch (error) {
    return { comments: [], error: toError(error) };
  }
}

export async function createPost(
  input: CreatePostInput,
): Promise<{ id: string | null; error: Error | null }> {
  if (!supabase) return { id: null, error: new Error('not_configured') };

  try {
    const { data, error } = await supabase.rpc('create_post', {
      p_caption: input.caption.trim(),
      p_visibility: input.visibility,
      p_photo_path: input.photoPath ?? undefined,
      p_workout_session_id: input.workoutSessionId ?? undefined,
    });
    return { id: data ?? null, error: error ? new Error(error.message) : null };
  } catch (error) {
    return { id: null, error: toError(error) };
  }
}

export async function deletePost(postId: string): Promise<{ error: Error | null }> {
  if (!supabase) return { error: new Error('not_configured') };

  try {
    const { data, error } = await supabase.rpc('delete_post', { p_post_id: postId });
    if (error) return { error: new Error(error.message) };

    // Baris post sudah terhapus; kegagalan storage tidak boleh membatalkan UI.
    if (data) {
      await removePostPhoto(supabase, data).catch(() => undefined);
    }
    return { error: null };
  } catch (error) {
    return { error: toError(error) };
  }
}

/** Mengembalikan status reaksi setelah toggle: true = sekarang menyukai post. */
export async function togglePostReaction(
  postId: string,
): Promise<{ reacted: boolean | null; error: Error | null }> {
  if (!supabase) return { reacted: null, error: new Error('not_configured') };

  try {
    const { data, error } = await supabase.rpc('toggle_post_reaction', { p_post_id: postId });
    if (error) return { reacted: null, error: new Error(error.message) };
    return { reacted: Boolean(data), error: null };
  } catch (error) {
    return { reacted: null, error: toError(error) };
  }
}

export async function addPostComment(
  postId: string,
  body: string,
): Promise<{ id: string | null; error: Error | null }> {
  if (!supabase) return { id: null, error: new Error('not_configured') };

  try {
    const { data, error } = await supabase.rpc('add_post_comment', {
      p_post_id: postId,
      p_body: body.trim(),
    });
    return { id: data ?? null, error: error ? new Error(error.message) : null };
  } catch (error) {
    return { id: null, error: toError(error) };
  }
}

export async function deletePostComment(
  commentId: string,
): Promise<{ ok: boolean; error: Error | null }> {
  if (!supabase) return { ok: false, error: new Error('not_configured') };

  try {
    const { data, error } = await supabase.rpc('delete_post_comment', {
      p_comment_id: commentId,
    });
    if (error) return { ok: false, error: new Error(error.message) };
    return { ok: Boolean(data), error: null };
  } catch (error) {
    return { ok: false, error: toError(error) };
  }
}

export async function reportContent(
  targetType: ReportTargetType,
  targetId: string,
  reason: ReportReason,
  details: string,
): Promise<{ id: string | null; error: Error | null }> {
  if (!supabase) return { id: null, error: new Error('not_configured') };

  try {
    const { data, error } = await supabase.rpc('report_content', {
      p_target_type: targetType,
      p_target_id: targetId,
      p_reason: reason,
      p_details: details.trim(),
    });
    return { id: data ?? null, error: error ? new Error(error.message) : null };
  } catch (error) {
    return { id: null, error: toError(error) };
  }
}

export function isContentBlocked(error: Error | null): boolean {
  return Boolean(error && error.message.includes('content_blocked'));
}
