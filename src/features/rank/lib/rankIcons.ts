import type { RankTier } from '@/contracts';
import type { IconName } from '@/shared/ui/Icon';

import type { RankLiftKey } from '../types';
import type { RankDivision } from './rankDivisions';
import { normalizeRankTier } from './rankFormat';

export type { RankDivision } from './rankDivisions';

const SHIELD_ICONS: Record<Exclude<RankTier, 'Unranked'>, Record<RankDivision, IconName>> = {
  Iron: {
    1: 'rank-iron-1',
    2: 'rank-iron-2',
    3: 'rank-iron-3',
  },
  Bronze: {
    1: 'rank-bronze-1',
    2: 'rank-bronze-2',
    3: 'rank-bronze-3',
  },
  Silver: {
    1: 'rank-silver-1',
    2: 'rank-silver-2',
    3: 'rank-silver-3',
  },
  Gold: {
    1: 'rank-gold-1',
    2: 'rank-gold-2',
    3: 'rank-gold-3',
  },
  Platinum: {
    1: 'rank-platinum-1',
    2: 'rank-platinum-2',
    3: 'rank-platinum-3',
  },
  Diamond: {
    1: 'rank-diamond-1',
    2: 'rank-diamond-2',
    3: 'rank-diamond-3',
  },
  Elite: {
    1: 'rank-elite-1',
    2: 'rank-elite-2',
    3: 'rank-elite-3',
  },
};

const GLYPH_ICONS: Record<RankTier, IconName> = {
  Unranked: 'rank-unranked',
  Iron: 'rank-icon-iron',
  Bronze: 'rank-icon-bronze',
  Silver: 'rank-icon-silver',
  Gold: 'rank-icon-gold',
  Platinum: 'rank-icon-platinum',
  Diamond: 'rank-icon-diamond',
  Elite: 'rank-icon-elite',
};

export const rankLiftIcons: Record<RankLiftKey, IconName> = {
  squat: 'lift-squat',
  bench: 'lift-bench',
  deadlift: 'lift-deadlift',
};

/**
 * The rank engine stores tiers only, so division 1 is the deterministic shield
 * until division data exists. Callers can pass 2 or 3 once it is available.
 */
export function rankShieldIcon(tier: unknown, division: RankDivision = 1): IconName {
  const normalized = normalizeRankTier(tier);
  if (normalized === 'Unranked') return 'rank-unranked';
  return SHIELD_ICONS[normalized][division];
}

export function rankGlyphIcon(tier: unknown): IconName {
  return GLYPH_ICONS[normalizeRankTier(tier)];
}
