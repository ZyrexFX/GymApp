import type { RankTier } from '@/contracts';
import type { Locale } from '@/shared/i18n/types';
import type { IconName } from '@/shared/ui/Icon';

import type { RankLift, RankNextTier, RankRecord } from '../types';

const TIER_ACCENTS: Record<RankTier, string> = {
  Unranked: '#ACB4AD',
  Iron: '#AEB6BD',
  Bronze: '#D89A6A',
  Silver: '#C9D9E1',
  Gold: '#FFD188',
  Platinum: '#B8E0D0',
  Diamond: '#A9D8FF',
  Elite: '#FFB86B',
};

const TIER_BADGES: Record<RankTier, IconName> = {
  Unranked: 'rank-unranked',
  Iron: 'rank-iron-1',
  Bronze: 'rank-bronze-1',
  Silver: 'rank-silver-1',
  Gold: 'rank-gold-1',
  Platinum: 'rank-platinum-1',
  Diamond: 'rank-diamond-1',
  Elite: 'rank-elite-1',
};

function intlLocale(locale: Locale): string {
  return locale === 'id' ? 'id-ID' : 'en-US';
}

function asDisplayWeight(value: number): number {
  return Math.round(value * 10) / 10;
}

function formatWeight(value: number, locale: Locale): string {
  return new Intl.NumberFormat(intlLocale(locale), {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  }).format(value);
}

export function summarizeBodyWeight(lifts: RankLift[], locale: Locale): string | null {
  const weights = [
    ...new Set(
      lifts
        .map((lift) => lift.active?.bodyweight_kg)
        .filter((value): value is number => typeof value === 'number' && value > 0)
        .map(asDisplayWeight),
    ),
  ].sort((a, b) => a - b);

  if (weights.length === 0) return null;
  if (weights.length === 1) return formatWeight(weights[0], locale);

  return `${formatWeight(weights[0], locale)}–${formatWeight(weights[weights.length - 1], locale)}`;
}

export function rankProgress(active: RankRecord | null, nextTier: RankNextTier | null): number {
  if (!active || active.tier === 'Unranked') return 0;
  if (!nextTier) return 1;

  const target = nextTier.target_ratio;
  if (!Number.isFinite(target) || target <= 0) return 0;

  return Math.max(0, Math.min(1, active.ratio / target));
}

export function tierPalette(tier: RankTier | null | undefined): { accent: string } {
  return { accent: TIER_ACCENTS[tier ?? 'Unranked'] ?? TIER_ACCENTS.Unranked };
}

export function tierBadgeIcon(tier: RankTier | null | undefined): IconName {
  return TIER_BADGES[tier ?? 'Unranked'] ?? TIER_BADGES.Unranked;
}

export function formatRatioDisplay(value: number | null, locale: Locale): string {
  if (value === null || !Number.isFinite(value)) return '—';
  const formatted = new Intl.NumberFormat(intlLocale(locale), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
  return `${formatted}×`;
}

export function formatSignedKg(value: number | null, locale: Locale): string {
  if (value === null || !Number.isFinite(value)) return '—';
  const formatted = formatWeight(value, locale);
  return value > 0 ? `+${formatted} kg` : `${formatted} kg`;
}
