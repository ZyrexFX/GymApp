import { describe, expect, it } from 'vitest';

import type { RankLift, RankNextTier, RankRecord } from '../types';
import {
  formatRatioDisplay,
  formatSignedKg,
  rankProgress,
  summarizeBodyWeight,
  tierBadgeIcon,
  tierPalette,
} from './rankPresentation';

function record(overrides: Partial<RankRecord> = {}): RankRecord {
  return {
    record_id: 'record-1',
    tier: 'Silver',
    ratio: 1.176,
    e1rm_kg: 70,
    weight_kg: 60,
    reps: 5,
    bodyweight_kg: 59.5,
    achieved_at: '2026-12-08T00:00:00+00:00',
    ...overrides,
  };
}

function lift(
  key: RankLift['lift'],
  active: RankRecord | null,
  nextTier: RankNextTier | null = null,
): RankLift {
  return { lift: key, active, all_time: active, next_tier: nextTier, pending: null };
}

describe('summarizeBodyWeight', () => {
  it('returns null when no lift has an active record', () => {
    expect(summarizeBodyWeight([lift('squat', null)], 'en')).toBeNull();
  });

  it('formats one body weight with the selected decimal separator', () => {
    expect(summarizeBodyWeight([lift('squat', record())], 'en')).toBe('59.5');
    expect(summarizeBodyWeight([lift('squat', record())], 'id')).toBe('59,5');
  });

  it('returns a range when active records use different body weights', () => {
    expect(
      summarizeBodyWeight(
        [
          lift('squat', record({ bodyweight_kg: 59.5 })),
          lift('bench', record({ bodyweight_kg: 72 })),
        ],
        'en',
      ),
    ).toBe('59.5–72');
  });
});

describe('rankProgress', () => {
  it('is zero without an active record', () => {
    expect(rankProgress(null, null)).toBe(0);
  });

  it('is zero while the active record is unranked', () => {
    expect(
      rankProgress(record({ tier: 'Unranked', ratio: 0.4 }), {
        tier: 'Iron',
        gap_kg: 10,
        target_ratio: 0.5,
      }),
    ).toBe(0);
  });

  it('is full at the top tier', () => {
    expect(rankProgress(record({ tier: 'Elite', ratio: 2 }), null)).toBe(1);
  });

  it('clamps the active ratio against the next tier target', () => {
    expect(
      rankProgress(record({ ratio: 1.7 }), {
        tier: 'Gold',
        gap_kg: 5,
        target_ratio: 1.7,
      }),
    ).toBe(1);
  });
});

describe('formatRatioDisplay', () => {
  it('formats the ratio with two decimals and a multiplication sign', () => {
    expect(formatRatioDisplay(1.5649, 'en')).toBe('1.56×');
    expect(formatRatioDisplay(1.5649, 'id')).toBe('1,56×');
  });

  it('returns a dash when the ratio is missing', () => {
    expect(formatRatioDisplay(null, 'en')).toBe('—');
  });
});

describe('formatSignedKg', () => {
  it('adds the plus sign the design uses for the gap to the next tier', () => {
    expect(formatSignedKg(10.8, 'en')).toBe('+10.8 kg');
    expect(formatSignedKg(10.8, 'id')).toBe('+10,8 kg');
  });

  it('does not add a sign for zero or missing values', () => {
    expect(formatSignedKg(0, 'en')).toBe('0 kg');
    expect(formatSignedKg(null, 'en')).toBe('—');
  });
});

describe('tierPalette', () => {
  it('uses the tier accent from the Figma frame', () => {
    expect(tierPalette('Silver').accent).toBe('#C9D9E1');
    expect(tierPalette('Bronze').accent).toBe('#D89A6A');
    expect(tierPalette('Gold').accent).toBe('#FFD188');
  });

  it('uses a muted accent for unranked values', () => {
    expect(tierPalette(null).accent).toBe('#ACB4AD');
    expect(tierPalette('Unranked').accent).toBe('#ACB4AD');
  });
});

describe('tierBadgeIcon', () => {
  it('maps each tier to its shield badge', () => {
    expect(tierBadgeIcon('Iron')).toBe('rank-iron-1');
    expect(tierBadgeIcon('Bronze')).toBe('rank-bronze-1');
    expect(tierBadgeIcon('Silver')).toBe('rank-silver-1');
    expect(tierBadgeIcon('Gold')).toBe('rank-gold-1');
    expect(tierBadgeIcon('Platinum')).toBe('rank-platinum-1');
    expect(tierBadgeIcon('Diamond')).toBe('rank-diamond-1');
    expect(tierBadgeIcon('Elite')).toBe('rank-elite-1');
  });

  it('uses the unranked shield when no tier is available', () => {
    expect(tierBadgeIcon('Unranked')).toBe('rank-unranked');
    expect(tierBadgeIcon(null)).toBe('rank-unranked');
    expect(tierBadgeIcon(undefined)).toBe('rank-unranked');
  });
});
