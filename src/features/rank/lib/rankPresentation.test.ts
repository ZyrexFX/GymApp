import { describe, expect, it } from 'vitest';

import type { RankTier } from '@/contracts';
import { iconDefinitions } from '@/shared/ui/icon-data';

import type { RankLift, RankNextTier, RankRecord } from '../types';
import { rankShieldIcon } from './rankIcons';
import {
  formatRatioDisplay,
  formatSignedKg,
  rankProgress,
  summarizeBodyWeight,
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
  it('matches every rank tier with its authored shield icon color', () => {
    const tiers: RankTier[] = [
      'Unranked',
      'Iron',
      'Bronze',
      'Silver',
      'Gold',
      'Platinum',
      'Diamond',
      'Elite',
    ];

    for (const tier of tiers) {
      const icon = iconDefinitions[rankShieldIcon(tier)];
      expect(tierPalette(tier).accent).toBe('color' in icon ? icon.color : undefined);
    }
    expect(tierPalette('Gold').accent).toBe('#EDBF52');
  });

  it('uses the unranked shield color for missing or normalized unranked values', () => {
    expect(tierPalette(null).accent).toBe('#8892A3');
    expect(tierPalette('Unranked').accent).toBe('#8892A3');
  });
});
