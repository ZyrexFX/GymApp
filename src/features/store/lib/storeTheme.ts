import { Platform, type TextStyle, type ViewStyle } from 'react-native';

import { fonts } from '@/shared/theme/tokens';

/**
 * Feature-local values transcribed from the Store frames in the GymApp Figma.
 * Kept out of the shared tokens so Store can match the mockup without changing
 * the rest of the app.
 */
export const storeColors = {
  bg: '#141618',
  card: '#202326',
  cardBorder: '#34383A',
  raised: '#292D30',
  heading: '#F5F5ED',
  muted: '#ACB4AD',
  dim: '#99A09A',
  accent: '#D8FC68',
  gold: '#FFD188',
  balance: '#252B22',
  balanceBorder: 'rgba(216, 252, 104, 0.18)',
  buy: '#303B23',
  buyPressed: '#45532C',
  buyBorder: '#4C5E2E',
  buyText: '#D8FC68',
  disabled: '#24282B',
  disabledText: '#8F968F',
  danger: '#FCA5A5',
  dangerBg: '#3A2024',
  dangerBorder: 'rgba(239, 68, 68, 0.4)',
  warning: '#FFD188',
  warningBg: '#3A3220',
  warningBorder: 'rgba(255, 209, 136, 0.4)',
  success: '#D8FC68',
  successBg: '#22301B',
  successBorder: 'rgba(216, 252, 104, 0.35)',
  infoBg: '#292D30',
  infoBorder: '#34383A',
  commonTile: '#313735',
  commonIcon: '#D8FC68',
  rareTile: '#263849',
  rareIcon: '#86B7FF',
  epicTile: '#3A2B4E',
  epicIcon: '#C9A6FF',
} as const;

export const storeType = {
  eyebrow: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 1.3,
    textTransform: 'uppercase',
    color: storeColors.accent,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 31,
    lineHeight: 38,
    letterSpacing: 0.2,
    color: storeColors.heading,
  },
  titleDesktop: {
    fontSize: 40,
    lineHeight: 44,
  },
  subtitle: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 19,
    color: storeColors.muted,
  },
  label: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 9,
    lineHeight: 12,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: storeColors.dim,
  },
  sectionTitle: {
    fontFamily: fonts.displayBold,
    fontSize: 18,
    lineHeight: 22,
    color: storeColors.heading,
  },
  sectionTitleDesktop: {
    fontSize: 20,
    lineHeight: 24,
  },
  sectionMeta: {
    fontFamily: fonts.bodyMedium,
    fontSize: 9,
    lineHeight: 13,
    color: storeColors.dim,
  },
  sectionMetaDesktop: {
    fontSize: 10,
  },
  cardLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    lineHeight: 13,
    color: storeColors.muted,
  },
  cardTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    lineHeight: 18,
    color: storeColors.heading,
  },
  cardTitleDesktop: {
    fontSize: 15,
    lineHeight: 19,
  },
  body: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 19,
    color: storeColors.muted,
  },
  small: {
    fontFamily: fonts.body,
    fontSize: 11,
    lineHeight: 16,
    color: storeColors.muted,
  },
  price: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    lineHeight: 16,
    color: storeColors.heading,
  },
  priceUnit: {
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 16,
    color: storeColors.muted,
  },
  balanceValue: {
    fontFamily: fonts.displayBold,
    fontSize: 20,
    lineHeight: 22,
    color: storeColors.heading,
    fontVariant: ['tabular-nums'],
  },
  countdown: {
    fontFamily: fonts.displayBold,
    fontSize: 16,
    lineHeight: 18,
    color: storeColors.heading,
    fontVariant: ['tabular-nums'],
  },
  button: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    lineHeight: 16,
  },
} satisfies Record<string, TextStyle>;

export const storeFocusRing =
  Platform.OS === 'web'
    ? ({
        outlineStyle: 'solid',
        outlineWidth: 2,
        outlineColor: storeColors.accent,
        outlineOffset: 2,
      } as unknown as ViewStyle)
    : null;
