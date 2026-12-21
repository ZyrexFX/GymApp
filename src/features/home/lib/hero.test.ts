import { describe, expect, it } from 'vitest';

import {
  BARBELL_MAX_WIDTH,
  BEL_MAX_WIDTH,
  HERO_STAGE_HEIGHT,
  HERO_STAGE_WIDTH,
  barbellTierForLevel,
  heroStageSize,
  snapSlide,
} from './hero';

describe('barbellTierForLevel', () => {
  it.each([
    [1, 1],
    [9, 1],
    [10, 2],
    [24, 2],
    [25, 3],
    [49, 3],
    [50, 4],
    [99, 4],
  ] as const)('level %i uses tier %i', (level, tier) => {
    expect(barbellTierForLevel(level)).toBe(tier);
  });

  it('falls back to tier 1 for invalid values', () => {
    expect(barbellTierForLevel(0)).toBe(1);
    expect(barbellTierForLevel(Number.NaN)).toBe(1);
  });
});

describe('heroStageSize', () => {
  it('matches the mockup stage at 457 px', () => {
    expect(heroStageSize(457)).toEqual({
      width: HERO_STAGE_WIDTH,
      height: HERO_STAGE_HEIGHT,
      barbellWidth: BARBELL_MAX_WIDTH,
      belWidth: BEL_MAX_WIDTH,
    });
  });

  it('scales down proportionally on narrow phones', () => {
    const narrow = heroStageSize(360);
    expect(narrow.width).toBe(156);
    expect(narrow.height).toBe(Math.round((HERO_STAGE_HEIGHT * 156) / HERO_STAGE_WIDTH));
    expect(narrow.barbellWidth).toBe(Math.round((BARBELL_MAX_WIDTH * 156) / HERO_STAGE_WIDTH));
    expect(narrow.belWidth).toBe(Math.round((BEL_MAX_WIDTH * 156) / HERO_STAGE_WIDTH));
  });

  it('never grows beyond the desktop mockup size', () => {
    expect(heroStageSize(1440).width).toBe(HERO_STAGE_WIDTH);
  });
});

describe('snapSlide', () => {
  it('advances to Bel on a left swipe past half the stage', () => {
    expect(snapSlide(0, -120, 0, 196)).toBe(1);
  });

  it('returns to the barbell on a right swipe', () => {
    expect(snapSlide(1, 120, 0, 196)).toBe(0);
  });

  it('uses fling velocity when the drag is short', () => {
    expect(snapSlide(0, -20, -0.8, 196)).toBe(1);
    expect(snapSlide(1, 20, 0.8, 196)).toBe(0);
  });

  it('snaps back when the drag is small and slow', () => {
    expect(snapSlide(0, -20, 0, 196)).toBe(0);
    expect(snapSlide(1, 20, 0, 196)).toBe(1);
  });
});
