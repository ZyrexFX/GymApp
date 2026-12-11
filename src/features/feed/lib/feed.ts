import type {
  FeedCursor,
  FeedPost,
  FeedSummary,
  FeedSummaryExercise,
  PostVisibility,
  ReportReason,
} from '../types';
import { POST_VISIBILITIES, REPORT_REASONS } from '../types';

export const MAX_CAPTION_LENGTH = 1000;
export const MAX_COMMENT_LENGTH = 500;
export const MAX_REPORT_DETAILS_LENGTH = 1000;

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function toInteger(value: unknown): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? Math.max(0, Math.trunc(parsed)) : 0;
}

function toOptionalNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseExercise(value: unknown): FeedSummaryExercise | null {
  const row = asRecord(value);
  if (!row) return null;

  const slug = typeof row.slug === 'string' ? row.slug : null;
  const nameEn = typeof row.name_en === 'string' ? row.name_en : null;
  const nameId = typeof row.name_id === 'string' ? row.name_id : null;
  if (!slug || !nameEn || !nameId) return null;

  return {
    slug,
    nameEn,
    nameId,
    sets: toInteger(row.sets),
    bestWeightKg: toOptionalNumber(row.best_weight_kg),
    bestReps: toOptionalNumber(row.best_reps),
  };
}

/**
 * Ringkasan datang sebagai JSONB. Nilai yang tidak dikenal dibuang supaya
 * angka aneh dari data lama tidak pernah dirender sebagai ringkasan sah.
 */
export function parseFeedSummary(value: unknown): FeedSummary | null {
  const row = asRecord(value);
  if (!row) return null;

  const sessionName =
    typeof row.session_name === 'string' && row.session_name.trim() !== ''
      ? row.session_name
      : null;
  const setCount = toInteger(row.set_count);
  const exerciseCount = toInteger(row.exercise_count);
  const totalVolumeKg = Math.max(0, toOptionalNumber(row.total_volume_kg) ?? 0);
  const exercises = Array.isArray(row.exercises)
    ? row.exercises.map(parseExercise).filter((item): item is FeedSummaryExercise => item !== null)
    : [];

  if (setCount === 0 && exerciseCount === 0 && exercises.length === 0) return null;

  return {
    sessionName,
    setCount,
    exerciseCount,
    totalVolumeKg,
    exercises,
  };
}

export function parseVisibility(value: unknown): PostVisibility | null {
  return typeof value === 'string' && (POST_VISIBILITIES as string[]).includes(value)
    ? (value as PostVisibility)
    : null;
}

export function parseReportReason(value: unknown): ReportReason | null {
  return typeof value === 'string' && (REPORT_REASONS as string[]).includes(value)
    ? (value as ReportReason)
    : null;
}

export function exerciseName(exercise: FeedSummaryExercise, language: 'id' | 'en'): string {
  return language === 'id' ? exercise.nameId : exercise.nameEn;
}

export function visibilityKey(visibility: PostVisibility): string {
  return `social.feed.visibility.${visibility}`;
}

export function reportReasonKey(reason: ReportReason): string {
  return `social.feed.report.reasons.${reason}`;
}

/** Komentar boleh dihapus oleh penulis komentar atau pemilik post. */
export function canDeleteComment(
  comment: { mine: boolean },
  post: { mine: boolean },
): boolean {
  return comment.mine || post.mine;
}

/** Cursor untuk halaman berikutnya; null saat halaman terakhir kosong. */
export function cursorFromPosts(posts: FeedPost[]): FeedCursor | null {
  const last = posts.at(-1);
  return last ? { createdAt: last.createdAt, id: last.id } : null;
}

/** Gabungkan halaman baru tanpa menduplikasi post yang sudah dimuat. */
export function mergePosts(current: FeedPost[], incoming: FeedPost[]): FeedPost[] {
  const seen = new Set(current.map((post) => post.id));
  return [...current, ...incoming.filter((post) => !seen.has(post.id))];
}

/** Cocok dengan aturan server: caption, foto, atau ringkasan sesi wajib ada. */
export function isPostContentPresent({
  caption,
  photoPath,
  hasSummary,
}: {
  caption: string;
  photoPath: string | null;
  hasSummary: boolean;
}): boolean {
  return caption.trim().length > 0 || Boolean(photoPath) || hasSummary;
}

/** Reaksi optimistis: hitungan tidak boleh turun di bawah nol. */
export function reactionAfterToggle(
  post: Pick<FeedPost, 'reacted' | 'reactionCount'>,
): Pick<FeedPost, 'reacted' | 'reactionCount'> {
  return post.reacted
    ? { reacted: false, reactionCount: Math.max(0, post.reactionCount - 1) }
    : { reacted: true, reactionCount: post.reactionCount + 1 };
}
