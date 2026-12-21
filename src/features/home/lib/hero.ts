/**
 * Constants and pure helpers for the dual home hero (barbell + Bel).
 * Kept here so the timing and level thresholds are easy to tune and test.
 */
export const HERO_STAGE_WIDTH = 196;
export const HERO_STAGE_HEIGHT = 160;
export const BARBELL_MAX_WIDTH = 158;
export const BEL_MAX_WIDTH = 128;
export const HERO_IDLE_MS = 15_000;
export const HERO_SLIDE_MS = 320;
export const HERO_FADE_MS = 150;
export const BEL_WAVE_MS = 1_600;

export type HeroSlideIndex = 0 | 1;
export type BarbellTier = 1 | 2 | 3 | 4;

/** Barbell tier adds plates at level 10, 25, and 50. */
export function barbellTierForLevel(level: number): BarbellTier {
  if (!Number.isFinite(level) || level < 10) return 1;
  if (level < 25) return 2;
  if (level < 50) return 3;
  return 4;
}

/**
 * The mockup phone is 457 px wide and uses a 196 x 160 stage. Narrower phones
 * scale the whole stage down proportionally so the text column keeps room.
 */
export function heroStageSize(viewportWidth: number) {
  const safeWidth = Number.isFinite(viewportWidth) && viewportWidth > 0 ? viewportWidth : 457;
  const width = Math.max(156, Math.min(HERO_STAGE_WIDTH, Math.round(safeWidth * 0.43)));
  const scale = width / HERO_STAGE_WIDTH;
  return {
    width,
    height: Math.round(HERO_STAGE_HEIGHT * scale),
    barbellWidth: Math.round(BARBELL_MAX_WIDTH * scale),
    belWidth: Math.round(BEL_MAX_WIDTH * scale),
  };
}

export function clampProgress(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/**
 * Decide the slide after a horizontal drag release.
 * Negative dx / velocity means the finger moved left (toward Bel).
 */
export function snapSlide(
  startIndex: HeroSlideIndex,
  dx: number,
  velocityX: number,
  stageWidth: number,
): HeroSlideIndex {
  if (Math.abs(velocityX) > 0.35) {
    return velocityX < 0 ? 1 : 0;
  }
  const width = stageWidth > 0 ? stageWidth : HERO_STAGE_WIDTH;
  const progress = clampProgress(startIndex - dx / width);
  return progress >= 0.5 ? 1 : 0;
}
