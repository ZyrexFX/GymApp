export type PostVisibility = 'friends' | 'private';

export const POST_VISIBILITIES: PostVisibility[] = ['friends', 'private'];

export type ReportTargetType = 'post' | 'comment' | 'profile';

export type ReportReason = 'spam' | 'harassment' | 'nudity' | 'misinformation' | 'other';

export const REPORT_REASONS: ReportReason[] = [
  'spam',
  'harassment',
  'nudity',
  'misinformation',
  'other',
];

/** Satu latihan di ringkasan sesi yang disusun server. */
export type FeedSummaryExercise = {
  slug: string;
  nameEn: string;
  nameId: string;
  sets: number;
  bestWeightKg: number | null;
  bestReps: number | null;
};

/** Ringkasan sesi pada post. Semua angka berasal dari server. */
export type FeedSummary = {
  sessionName: string | null;
  setCount: number;
  exerciseCount: number;
  totalVolumeKg: number;
  exercises: FeedSummaryExercise[];
};

export type FeedAuthor = {
  userId: string;
  username: string;
  displayName: string | null;
  avatarPath: string | null;
  level: number | null;
  title: string | null;
  frameKey: string | null;
  squatTier: string | null;
  benchTier: string | null;
  deadliftTier: string | null;
};

export type FeedPost = {
  id: string;
  author: FeedAuthor;
  caption: string;
  photoPath: string | null;
  visibility: PostVisibility;
  summary: FeedSummary | null;
  createdAt: string;
  reactionCount: number;
  commentCount: number;
  reacted: boolean;
  mine: boolean;
};

export type FeedComment = {
  id: string;
  author: FeedAuthor;
  body: string;
  createdAt: string;
  mine: boolean;
};

export type FeedCursor = {
  createdAt: string;
  id: string;
};

export type FeedPage = {
  posts: FeedPost[];
  nextCursor: FeedCursor | null;
};

export type CreatePostInput = {
  caption: string;
  visibility: PostVisibility;
  photoPath: string | null;
  workoutSessionId: string | null;
};
