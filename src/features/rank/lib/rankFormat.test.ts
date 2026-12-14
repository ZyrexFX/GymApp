import { describe, expect, it } from 'vitest';

import {
  formatAchievedAt,
  formatGapKg,
  formatRatio,
  normalizeRankTier,
} from './rankFormat';

describe('normalizeRankTier', () => {
  it('keeps every tier from the profile contract', () => {
    expect(normalizeRankTier('Bronze')).toBe('Bronze');
    expect(normalizeRankTier('Elite')).toBe('Elite');
  });

  it('falls back to Unranked for null and unknown values', () => {
    expect(normalizeRankTier(null)).toBe('Unranked');
    expect(normalizeRankTier('Mythic')).toBe('Unranked');
  });
});

describe('formatRatio', () => {
  it('shows exactly three decimals in English', () => {
    expect(formatRatio(1, 'en')).toBe('1.000');
  });

  it('uses the Indonesian decimal separator', () => {
    expect(formatRatio(0.8167, 'id')).toBe('0,817');
  });

  it('returns a dash when a lift has no ratio yet', () => {
    expect(formatRatio(null, 'en')).toBe('—');
  });
});

describe('formatGapKg', () => {
  it('shows one decimal place with the kg unit', () => {
    expect(formatGapKg(7.25, 'en')).toBe('7.3 kg');
  });

  it('returns a dash when the top tier is already reached', () => {
    expect(formatGapKg(null, 'en')).toBe('—');
  });
});

describe('formatAchievedAt', () => {
  it('formats an ISO timestamp in UTC', () => {
    expect(formatAchievedAt('2026-12-07T19:30:00Z', 'en')).toBe('Dec 7, 2026');
  });

  it('returns a dash for a missing timestamp', () => {
    expect(formatAchievedAt(null, 'en')).toBe('—');
  });
});
