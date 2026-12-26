import type { RankTier } from '@/contracts';

import { rankLiftOrder, type RankLiftKey, type RankRecord, type RankSnapshot } from '../types';
import { normalizeRankTier } from './rankFormat';

export type RankDivision = 1 | 2 | 3;

type ThresholdGender = 'male' | 'female';
type ThresholdTier = 'Bronze' | 'Silver' | 'Gold' | 'Platinum' | 'Diamond' | 'Elite';

export const RANK_TIER_ORDER: RankTier[] = [
  'Unranked',
  'Iron',
  'Bronze',
  'Silver',
  'Gold',
  'Platinum',
  'Diamond',
  'Elite',
];

const THRESHOLD_TIERS: ThresholdTier[] = [
  'Bronze',
  'Silver',
  'Gold',
  'Platinum',
  'Diamond',
  'Elite',
];

/**
 * PRD-derived min ratios from `public.rank_thresholds`
 * (supabase/migrations/20261207090000_b_rank_engine.sql). The server still
 * owns tier assignment; this table is only used to derive the 1-3 division
 * presentation the API does not expose yet.
 */
const THRESHOLDS: Record<ThresholdGender, Record<RankLiftKey, Record<ThresholdTier, number>>> = {
  male: {
    squat: { Bronze: 0.75, Silver: 1.125, Gold: 1.5, Platinum: 1.8, Diamond: 2.1, Elite: 2.4 },
    bench: { Bronze: 0.5, Silver: 0.75, Gold: 1.0, Platinum: 1.2, Diamond: 1.4, Elite: 1.6 },
    deadlift: {
      Bronze: 1.0,
      Silver: 1.5,
      Gold: 2.0,
      Platinum: 2.4,
      Diamond: 2.8,
      Elite: 3.2,
    },
  },
  female: {
    squat: { Bronze: 0.6, Silver: 0.9, Gold: 1.2, Platinum: 1.44, Diamond: 1.68, Elite: 1.92 },
    bench: { Bronze: 0.35, Silver: 0.525, Gold: 0.7, Platinum: 0.84, Diamond: 0.98, Elite: 1.12 },
    deadlift: {
      Bronze: 0.8,
      Silver: 1.2,
      Gold: 1.6,
      Platinum: 1.92,
      Diamond: 2.24,
      Elite: 2.56,
    },
  },
};

export type RankDivisionNext = {
  tier: RankTier;
  division: RankDivision;
  targetRatio: number;
};

export type RankNextDivisionGap = RankDivisionNext & {
  targetE1rmKg: number;
  gapKg: number;
};

export type TripleGoldRemaining = {
  lift: RankLiftKey;
  currentE1rmKg: number | null;
  targetE1rmKg: number | null;
  gapKg: number | null;
};

export type TripleGoldContext = {
  count: number;
  total: 3;
  achieved: boolean;
  remaining: TripleGoldRemaining[];
};

export function rankTierRank(tier: RankTier): number {
  const index = RANK_TIER_ORDER.indexOf(tier);
  return index < 0 ? 0 : index;
}

function thresholdGender(gender: string | null | undefined): ThresholdGender | null {
  return gender === 'male' || gender === 'female' ? gender : null;
}

function tierBounds(
  gender: ThresholdGender,
  lift: RankLiftKey,
  tier: RankTier,
): { min: number; max: number } | null {
  if (tier === 'Unranked') return null;

  const table = THRESHOLDS[gender][lift];
  if (tier === 'Iron') return { min: 0, max: table.Bronze };

  const thresholdIndex = THRESHOLD_TIERS.indexOf(tier as ThresholdTier);
  if (thresholdIndex < 0) return null;

  const min = table[tier as ThresholdTier];
  const nextTier = THRESHOLD_TIERS[thresholdIndex + 1];
  if (nextTier) {
    return { min, max: table[nextTier] };
  }

  // The PRD table has no ceiling above Elite. Extend the last tier span so
  // Elite still has three deterministic division bands.
  const previous = table.Diamond;
  return { min, max: min + (min - previous) };
}

function clampDivision(value: number): RankDivision {
  if (value <= 1) return 1;
  if (value >= 3) return 3;
  return value as RankDivision;
}

export function rankDivisionFor(
  tierInput: unknown,
  lift: RankLiftKey,
  ratio: number | null | undefined,
  genderInput: string | null | undefined,
): RankDivision | null {
  const tier = normalizeRankTier(tierInput);
  const gender = thresholdGender(genderInput);
  if (tier === 'Unranked' || gender === null) return null;
  if (typeof ratio !== 'number' || !Number.isFinite(ratio)) return null;

  const bounds = tierBounds(gender, lift, tier);
  if (!bounds) return null;

  const span = bounds.max - bounds.min;
  if (span <= 0) return 1;

  const progress = (ratio - bounds.min) / span;
  return clampDivision(Math.floor(progress * 3 + 1e-9) + 1);
}

export function rankDivisionLabel(tierInput: unknown, division?: RankDivision | null): string {
  const tier = normalizeRankTier(tierInput);
  if (tier === 'Unranked') return 'Unranked';
  return division ? `${tier} ${division}` : tier;
}

export function rankRecordDivision(
  record: Pick<RankRecord, 'tier' | 'ratio'> | null | undefined,
  lift: RankLiftKey,
  gender: string | null | undefined,
): RankDivision | null {
  if (!record) return null;
  return rankDivisionFor(record.tier, lift, record.ratio, gender);
}

export function rankNextDivision(
  tierInput: unknown,
  division: RankDivision,
  lift: RankLiftKey,
  genderInput: string | null | undefined,
): RankDivisionNext | null {
  const tier = normalizeRankTier(tierInput);
  const gender = thresholdGender(genderInput);
  if (tier === 'Unranked' || gender === null) return null;

  const bounds = tierBounds(gender, lift, tier);
  if (!bounds) return null;

  const band = (bounds.max - bounds.min) / 3;
  if (band <= 0) return null;

  if (division < 3) {
    const nextDivision = (division + 1) as RankDivision;
    return {
      tier,
      division: nextDivision,
      targetRatio: bounds.min + band * division,
    };
  }

  const currentIndex = RANK_TIER_ORDER.indexOf(tier);
  const nextTier = RANK_TIER_ORDER[currentIndex + 1];
  const nextBounds =
    nextTier && nextTier !== 'Unranked' ? tierBounds(gender, lift, nextTier) : null;
  if (!nextTier || !nextBounds) return null;

  return { tier: nextTier, division: 1, targetRatio: nextBounds.min };
}

export function rankNextDivisionGap(
  record: Pick<RankRecord, 'tier' | 'ratio' | 'bodyweight_kg' | 'e1rm_kg'> | null | undefined,
  lift: RankLiftKey,
  gender: string | null | undefined,
): RankNextDivisionGap | null {
  if (!record) return null;

  const division = rankDivisionFor(record.tier, lift, record.ratio, gender);
  if (!division) return null;

  const next = rankNextDivision(record.tier, division, lift, gender);
  if (!next) return null;

  const targetE1rmKg = Math.round(next.targetRatio * record.bodyweight_kg * 100) / 100;
  const gapKg = Math.max(0, Math.round((targetE1rmKg - record.e1rm_kg) * 100) / 100);

  return { ...next, targetE1rmKg, gapKg };
}

export function rankGoldThreshold(
  lift: RankLiftKey,
  genderInput: string | null | undefined,
): number | null {
  const gender = thresholdGender(genderInput);
  if (!gender) return null;
  return THRESHOLDS[gender][lift].Gold;
}

function goldEligible(tier: RankTier): boolean {
  return rankTierRank(tier) >= rankTierRank('Gold');
}

export function rankTripleGoldContext(
  snapshot: RankSnapshot | null,
  fallbackBodyweightKg?: number | null,
): TripleGoldContext | null {
  if (!snapshot) return null;

  const records = new Map<RankLiftKey, RankRecord | null>();
  for (const entry of snapshot.lifts) {
    records.set(entry.lift, entry.all_time ?? entry.active ?? null);
  }

  const fallback =
    typeof fallbackBodyweightKg === 'number' && fallbackBodyweightKg > 0
      ? fallbackBodyweightKg
      : null;
  const anyBodyweight =
    fallback ??
    snapshot.lifts
      .map((entry) => (entry.all_time ?? entry.active)?.bodyweight_kg ?? null)
      .find((value): value is number => typeof value === 'number' && value > 0) ??
    null;

  let count = 0;
  const remaining: TripleGoldRemaining[] = [];

  for (const lift of rankLiftOrder) {
    const record = records.get(lift) ?? null;
    const tier = record?.tier ?? 'Unranked';

    if (goldEligible(tier)) {
      count += 1;
      continue;
    }

    const threshold = rankGoldThreshold(lift, snapshot.gender);
    const bodyweight = record && record.bodyweight_kg > 0 ? record.bodyweight_kg : anyBodyweight;
    const targetE1rmKg =
      threshold !== null && bodyweight !== null
        ? Math.round(threshold * bodyweight * 100) / 100
        : null;
    const currentE1rmKg = record ? record.e1rm_kg : null;
    const gapKg =
      targetE1rmKg !== null
        ? Math.max(0, Math.round((targetE1rmKg - (currentE1rmKg ?? 0)) * 100) / 100)
        : null;

    remaining.push({ lift, currentE1rmKg, targetE1rmKg, gapKg });
  }

  return { count, total: 3, achieved: count >= 3, remaining };
}
