import type { RankTier } from '@/contracts';

export type RankPolicy = 'standard' | 'missing_gender' | 'unsupported_gender';

export type RankLiftKey = 'squat' | 'bench' | 'deadlift';

export const rankLiftOrder: RankLiftKey[] = ['squat', 'bench', 'deadlift'];

export type RankRecord = {
  record_id: string;
  tier: RankTier;
  ratio: number;
  e1rm_kg: number;
  weight_kg: number;
  reps: number;
  bodyweight_kg: number;
  achieved_at: string;
  confirmed_at?: string | null;
};

export type RankNextTier = {
  tier: RankTier;
  gap_kg: number;
  target_ratio: number;
};

export type RankPending = {
  record_id: string;
  e1rm_kg: number;
  ratio: number;
  achieved_at: string;
};

export type RankLift = {
  lift: RankLiftKey;
  active: RankRecord | null;
  all_time: RankRecord | null;
  next_tier: RankNextTier | null;
  pending: RankPending | null;
};

export type RankSnapshot = {
  gender: string | null;
  policy: RankPolicy;
  active_window_days: number;
  generated_at: string;
  lifts: RankLift[];
};
