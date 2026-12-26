import { describe, expect, it } from 'vitest';

import type { RankLift, RankLiftKey, RankRecord, RankSnapshot } from '../types';
import {
  rankDivisionFor,
  rankDivisionLabel,
  rankGoldThreshold,
  rankNextDivision,
  rankNextDivisionGap,
  rankRecordDivision,
  rankTripleGoldContext,
} from './rankDivisions';

function record(overrides: Partial<RankRecord> = {}): RankRecord {
  return {
    record_id: 'record-1',
    tier: 'Gold',
    ratio: 1,
    e1rm_kg: 70,
    weight_kg: 60,
    reps: 5,
    bodyweight_kg: 70,
    achieved_at: '2026-12-14T08:00:00Z',
    ...overrides,
  };
}

function lift(key: RankLiftKey, allTime: RankRecord | null): RankLift {
  return { lift: key, active: allTime, all_time: allTime, next_tier: null, pending: null };
}

function snapshot(
  records: Partial<Record<RankLiftKey, RankRecord | null>>,
  gender: string | null = 'male',
): RankSnapshot {
  return {
    gender,
    policy: 'standard',
    active_window_days: 180,
    generated_at: '2026-12-14T08:00:00Z',
    lifts: [
      lift('squat', records.squat ?? null),
      lift('bench', records.bench ?? null),
      lift('deadlift', records.deadlift ?? null),
    ],
  };
}

describe('rankDivisions', () => {
  it('splits each tier into three deterministic divisions', () => {
    expect(rankDivisionFor('Gold', 'bench', 1, 'male')).toBe(1);
    expect(rankDivisionFor('Gold', 'bench', 1.07, 'male')).toBe(2);
    expect(rankDivisionFor('Gold', 'bench', 1.14, 'male')).toBe(3);

    expect(rankDivisionFor('Iron', 'bench', 0.2, 'male')).toBe(2);
    expect(rankDivisionFor('Iron', 'bench', 0.4, 'male')).toBe(3);
    expect(rankDivisionFor('Silver', 'bench', 0.94, 'male')).toBe(3);

    expect(rankDivisionFor('Gold', 'bench', 0.7, 'female')).toBe(1);
    expect(rankDivisionFor('Unranked', 'bench', 0.5, 'male')).toBeNull();
    expect(rankDivisionFor('Gold', 'bench', 1, null)).toBeNull();
    expect(rankDivisionFor('Gold', 'bench', null, 'male')).toBeNull();
  });

  it('labels divisions and derives record divisions', () => {
    expect(rankDivisionLabel('Unranked', null)).toBe('Unranked');
    expect(rankDivisionLabel('Gold', null)).toBe('Gold');
    expect(rankDivisionLabel('Gold', 2)).toBe('Gold 2');
    expect(rankRecordDivision(record({ ratio: 0.94, tier: 'Silver' }), 'bench', 'male')).toBe(3);
    expect(rankRecordDivision(null, 'bench', 'male')).toBeNull();
  });

  it('computes the next division and rolls over to the next tier', () => {
    const nextDivision = rankNextDivision('Gold', 1, 'bench', 'male');
    expect(nextDivision).toMatchObject({ tier: 'Gold', division: 2 });
    expect(nextDivision?.targetRatio).toBeCloseTo(1 + 0.2 / 3, 6);

    expect(rankNextDivision('Gold', 3, 'bench', 'male')).toEqual({
      tier: 'Platinum',
      division: 1,
      targetRatio: 1.2,
    });
    expect(rankNextDivision('Elite', 3, 'bench', 'male')).toBeNull();
  });

  it('turns the next division ratio into a target e1RM and kg gap', () => {
    const gap = rankNextDivisionGap(record(), 'bench', 'male');

    expect(gap).toMatchObject({
      tier: 'Gold',
      division: 2,
      targetE1rmKg: 74.67,
      gapKg: 4.67,
    });
    expect(gap?.targetRatio).toBeCloseTo(1 + 0.2 / 3, 6);
    expect(rankNextDivisionGap(null, 'bench', 'male')).toBeNull();
  });

  it('exposes Gold thresholds and Triple Gold progress', () => {
    expect(rankGoldThreshold('squat', 'male')).toBe(1.5);
    expect(rankGoldThreshold('bench', 'female')).toBe(0.7);
    expect(rankGoldThreshold('bench', null)).toBeNull();

    const context = rankTripleGoldContext(
      snapshot({
        bench: record({ record_id: 'bench-1', ratio: 1 }),
        deadlift: record({ record_id: 'deadlift-1', ratio: 2, e1rm_kg: 140 }),
        squat: record({
          record_id: 'squat-1',
          tier: 'Silver',
          ratio: 99.2 / 70,
          e1rm_kg: 99.2,
        }),
      }),
    );

    expect(context).toEqual({
      count: 2,
      total: 3,
      achieved: false,
      remaining: [
        {
          lift: 'squat',
          currentE1rmKg: 99.2,
          targetE1rmKg: 105,
          gapKg: 5.8,
        },
      ],
    });

    const achieved = rankTripleGoldContext(
      snapshot({
        squat: record({ record_id: 'squat-2', tier: 'Gold' }),
        bench: record({ record_id: 'bench-2', tier: 'Gold' }),
        deadlift: record({ record_id: 'deadlift-2', tier: 'Platinum' }),
      }),
    );
    expect(achieved).toMatchObject({ count: 3, total: 3, achieved: true, remaining: [] });

    expect(rankTripleGoldContext(null)).toBeNull();
  });

  it('uses a fallback body weight when a remaining lift has no record', () => {
    const context = rankTripleGoldContext(
      snapshot({
        bench: record({ record_id: 'bench-3', tier: 'Gold' }),
      }),
      70,
    );

    expect(context?.count).toBe(1);
    expect(context?.remaining).toEqual([
      {
        lift: 'squat',
        currentE1rmKg: null,
        targetE1rmKg: 105,
        gapKg: 105,
      },
      {
        lift: 'deadlift',
        currentE1rmKg: null,
        targetE1rmKg: 140,
        gapKg: 140,
      },
    ]);
  });
});
