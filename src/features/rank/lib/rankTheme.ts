import type { TextStyle } from 'react-native';

import { fonts } from '@/shared/theme/tokens';

/**
 * Nilai visual dari frame Figma `EN 05 · Strength Rank` (390 x 820).
 * Disimpan lokal di fitur Rank supaya token global tidak berubah.
 */
export const rankColors = {
  bg: '#141618',
  card: '#202326',
  cardBorder: '#34383A',
  chip: '#2A2E31',
  badge: '#343538',
  track: '#323432',
  heading: '#F5F5ED',
  body: '#ACB4AD',
  accent: '#D8FC68',
  footnote: '#1B1D20',
  summaryWeight: '#23291B',
  summaryWeightBorder: '#3B4526',
} as const;

export const rankType = {
  eyebrow: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    lineHeight: 13,
    letterSpacing: 0.4,
    color: rankColors.accent,
    textTransform: 'uppercase',
  },
  title: {
    fontFamily: fonts.bodyBold,
    fontSize: 31,
    lineHeight: 38,
    color: rankColors.heading,
  },
  titleDesktop: {
    fontSize: 38,
    lineHeight: 46,
  },
  subtitle: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    lineHeight: 16,
    color: rankColors.body,
  },
  subtitleDesktop: {
    fontSize: 14,
    lineHeight: 20,
  },
  panelLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 0.7,
    color: rankColors.body,
    textTransform: 'uppercase',
  },
  panelValue: {
    fontFamily: fonts.bodyBold,
    fontSize: 24,
    lineHeight: 28,
    color: rankColors.heading,
  },
  panelValueAccent: {
    color: rankColors.accent,
  },
  howToTitle: {
    fontFamily: fonts.bodyBold,
    fontSize: 18,
    lineHeight: 23,
    color: rankColors.heading,
  },
  howToItemTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    lineHeight: 17,
    color: rankColors.heading,
  },
  chip: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    lineHeight: 13,
    color: rankColors.heading,
  },
  chipMuted: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    lineHeight: 13,
    color: rankColors.body,
  },
  cardTitle: {
    fontFamily: fonts.bodyBold,
    fontSize: 16,
    lineHeight: 20,
    color: rankColors.heading,
  },
  badge: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    lineHeight: 13,
  },
  metricLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    lineHeight: 13,
    letterSpacing: 0.6,
    color: rankColors.body,
    textTransform: 'uppercase',
  },
  metricValue: {
    fontFamily: fonts.bodyBold,
    fontSize: 24,
    lineHeight: 28,
    color: rankColors.heading,
    fontVariant: ['tabular-nums'],
  },
  gap: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    lineHeight: 13,
  },
  meta: {
    fontFamily: fonts.bodyMedium,
    fontSize: 11,
    lineHeight: 15,
    color: rankColors.body,
  },
  footnote: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    lineHeight: 16,
    color: rankColors.body,
  },
} satisfies Record<string, TextStyle>;
