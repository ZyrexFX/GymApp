import { describe, expect, it } from 'vitest';

import { normalizeRankSnapshot } from './rankSnapshot';

const valid = {
  gender: 'male',
  policy: 'standard',
  active_window_days: 180,
  generated_at: '2026-12-07T10:00:00Z',
  lifts: [
    {
      lift: 'squat',
      active: {
        record_id: 'record-1',
        tier: 'Gold',
        ratio: 1.75,
        e1rm_kg: 122.5,
        weight_kg: 105,
        reps: 5,
        bodyweight_kg: 70,
        achieved_at: '2026-11-27T10:00:00Z',
        confirmed_at: null,
      },
      all_time: null,
      next_tier: { tier: 'Platinum', gap_kg: 3.5, target_ratio: 1.8 },
      pending: null,
    },
    { lift: 'bench', active: null, all_time: null, next_tier: null, pending: null },
    { lift: 'deadlift', active: null, all_time: null, next_tier: null, pending: null },
  ],
};

describe('normalizeRankSnapshot', () => {
  it('keeps a valid snapshot intact', () => {
    const snapshot = normalizeRankSnapshot(valid);
    expect(snapshot).not.toBeNull();
    expect(snapshot?.gender).toBe('male');
    expect(snapshot?.lifts[0].active?.tier).toBe('Gold');
    expect(snapshot?.lifts[0].next_tier?.gap_kg).toBe(3.5);
    expect(snapshot?.lifts[1].active).toBeNull();
  });

  it('always returns the three lifts in order', () => {
    const snapshot = normalizeRankSnapshot({
      ...valid,
      lifts: [{ lift: 'deadlift', active: null, all_time: null, next_tier: null, pending: null }],
    });
    expect(snapshot?.lifts.map((lift) => lift.lift)).toEqual(['squat', 'bench', 'deadlift']);
  });

  it('falls back to Unranked for unknown tiers', () => {
    const snapshot = normalizeRankSnapshot({
      ...valid,
      lifts: [
        {
          ...valid.lifts[0],
          active: { ...valid.lifts[0].active, tier: 'Mythic' },
        },
        ...valid.lifts.slice(1),
      ],
    });
    expect(snapshot?.lifts[0].active?.tier).toBe('Unranked');
  });

  it('falls back to missing_gender for an unknown policy', () => {
    const snapshot = normalizeRankSnapshot({ ...valid, policy: 'mystery' });
    expect(snapshot?.policy).toBe('missing_gender');
  });

  it('returns null for values that are not snapshots', () => {
    expect(normalizeRankSnapshot(null)).toBeNull();
    expect(normalizeRankSnapshot('nope')).toBeNull();
    expect(normalizeRankSnapshot({ lifts: 'nope' })).toBeNull();
  });
});
