import type { RankTier } from '@/contracts';

import type { Locale } from '@/shared/i18n/types';

const RANK_TIERS: RankTier[] = [
  'Unranked',
  'Iron',
  'Bronze',
  'Silver',
  'Gold',
  'Platinum',
  'Diamond',
  'Elite',
];

const DASH = '\u2014';

export function normalizeRankTier(value: unknown): RankTier {
  return typeof value === 'string' && (RANK_TIERS as readonly string[]).includes(value)
    ? (value as RankTier)
    : 'Unranked';
}

function intlLocale(locale: Locale): string {
  return locale === 'id' ? 'id-ID' : 'en-US';
}

export function formatRatio(value: number | null, locale: Locale = 'en'): string {
  if (value === null || !Number.isFinite(value)) return DASH;
  return new Intl.NumberFormat(intlLocale(locale), {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  }).format(value);
}

export function formatGapKg(value: number | null, locale: Locale = 'en'): string {
  if (value === null || !Number.isFinite(value)) return DASH;
  const amount = new Intl.NumberFormat(intlLocale(locale), {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
  return `${amount} kg`;
}

export function formatAchievedAt(value: string | null, locale: Locale = 'en'): string {
  if (!value) return DASH;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return DASH;
  return new Intl.DateTimeFormat(intlLocale(locale), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}
