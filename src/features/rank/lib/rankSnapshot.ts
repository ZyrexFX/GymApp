import { normalizeRankTier } from './rankFormat';
import {
  rankLiftOrder,
  type RankLift,
  type RankLiftKey,
  type RankNextTier,
  type RankPending,
  type RankPolicy,
  type RankRecord,
  type RankSnapshot,
} from '../types';

const POLICIES: RankPolicy[] = ['standard', 'missing_gender', 'unsupported_gender'];

function asObject(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function normalizeRecord(value: unknown): RankRecord | null {
  const source = asObject(value);
  if (!source) return null;

  const recordId = asString(source.record_id);
  const ratio = asNumber(source.ratio);
  const e1rm = asNumber(source.e1rm_kg);
  const weight = asNumber(source.weight_kg);
  const bodyweight = asNumber(source.bodyweight_kg);
  const reps = asNumber(source.reps);
  const achievedAt = asString(source.achieved_at);

  if (
    !recordId ||
    ratio === null ||
    e1rm === null ||
    weight === null ||
    bodyweight === null ||
    reps === null ||
    !achievedAt
  ) {
    return null;
  }

  return {
    record_id: recordId,
    tier: normalizeRankTier(source.tier),
    ratio,
    e1rm_kg: e1rm,
    weight_kg: weight,
    reps,
    bodyweight_kg: bodyweight,
    achieved_at: achievedAt,
    confirmed_at: asString(source.confirmed_at),
  };
}

function normalizeNextTier(value: unknown): RankNextTier | null {
  const source = asObject(value);
  if (!source) return null;

  const gap = asNumber(source.gap_kg);
  const target = asNumber(source.target_ratio);
  if (gap === null || target === null) return null;

  return {
    tier: normalizeRankTier(source.tier),
    gap_kg: gap,
    target_ratio: target,
  };
}

function normalizePending(value: unknown): RankPending | null {
  const source = asObject(value);
  if (!source) return null;

  const recordId = asString(source.record_id);
  const e1rm = asNumber(source.e1rm_kg);
  const ratio = asNumber(source.ratio);
  const achievedAt = asString(source.achieved_at);

  if (!recordId || e1rm === null || ratio === null || !achievedAt) return null;

  return { record_id: recordId, e1rm_kg: e1rm, ratio, achieved_at: achievedAt };
}

function emptyLift(lift: RankLiftKey): RankLift {
  return { lift, active: null, all_time: null, next_tier: null, pending: null };
}

function normalizeLift(value: unknown): RankLift | null {
  const source = asObject(value);
  if (!source) return null;

  const lift = source.lift;
  if (lift !== 'squat' && lift !== 'bench' && lift !== 'deadlift') return null;

  return {
    lift,
    active: normalizeRecord(source.active),
    all_time: normalizeRecord(source.all_time),
    next_tier: normalizeNextTier(source.next_tier),
    pending: normalizePending(source.pending),
  };
}

export function normalizeRankSnapshot(value: unknown): RankSnapshot | null {
  const source = asObject(value);
  if (!source || !Array.isArray(source.lifts)) return null;

  const lifts = source.lifts
    .map(normalizeLift)
    .filter((lift): lift is RankLift => lift !== null);

  const ordered = rankLiftOrder.map(
    (key) => lifts.find((lift) => lift.lift === key) ?? emptyLift(key),
  );

  const policy = POLICIES.includes(source.policy as RankPolicy)
    ? (source.policy as RankPolicy)
    : 'missing_gender';

  return {
    gender: asString(source.gender),
    policy,
    active_window_days: asNumber(source.active_window_days) ?? 180,
    generated_at: asString(source.generated_at) ?? '',
    lifts: ordered,
  };
}
