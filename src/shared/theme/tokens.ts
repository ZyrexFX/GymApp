import type { TextStyle } from 'react-native';

/**
 * Token desain GymApp.
 * Sumber: design-system/gymapp/MASTER.md (Vibrant & Block-based, energy orange).
 * Semua layar memakai token ini; jangan menulis hex langsung di komponen.
 */
export const colors = {
  bg: '#1F2937',
  bgDeep: '#141B24',
  bgGlow: '#26313F',
  surface: '#313742',
  surfaceRaised: '#3A4150',
  surfaceSunken: '#262D38',
  text: '#F8FAFC',
  textMuted: '#CBD5E1',
  textDim: '#A3B0C2',
  primary: '#F97316',
  primarySoft: '#FDBA74',
  primaryDeep: '#C2410C',
  onPrimary: '#0F172A',
  accent: '#22C55E',
  accentSoft: '#86EFAC',
  onAccent: '#052E16',
  danger: '#EF4444',
  dangerSoft: '#FCA5A5',
  warning: '#FBBF24',
  border: '#374151',
  borderStrong: '#4B5563',
  focus: '#FDBA74',
  overlay: 'rgba(9, 13, 18, 0.72)',
  transparent: 'transparent',
} as const;

export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  xxxl: 64,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

export const fonts = {
  display: 'BarlowCondensed_800ExtraBold',
  displaySemi: 'BarlowCondensed_600SemiBold',
  displayBold: 'BarlowCondensed_700Bold',
  body: 'Barlow_400Regular',
  bodyMedium: 'Barlow_500Medium',
  bodySemiBold: 'Barlow_600SemiBold',
  bodyBold: 'Barlow_700Bold',
} as const;

export const type = {
  display: {
    fontFamily: fonts.display,
    fontSize: 46,
    lineHeight: 46,
    letterSpacing: 0.4,
    color: colors.text,
  },
  h1: {
    fontFamily: fonts.display,
    fontSize: 36,
    lineHeight: 38,
    letterSpacing: 0.2,
    color: colors.text,
  },
  h2: {
    fontFamily: fonts.display,
    fontSize: 28,
    lineHeight: 30,
    letterSpacing: 0.2,
    color: colors.text,
  },
  h3: {
    fontFamily: fonts.displaySemi,
    fontSize: 22,
    lineHeight: 26,
    color: colors.text,
  },
  body: {
    fontFamily: fonts.body,
    fontSize: 16,
    lineHeight: 24,
    color: colors.text,
  },
  bodyStrong: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 16,
    lineHeight: 24,
    color: colors.text,
  },
  small: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 21,
    color: colors.textMuted,
  },
  smallStrong: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    lineHeight: 21,
    color: colors.text,
  },
  tiny: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    lineHeight: 17,
    color: colors.textDim,
  },
  eyebrow: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: colors.primary,
  },
  button: {
    fontFamily: fonts.displayBold,
    fontSize: 17,
    lineHeight: 20,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  numeric: {
    fontFamily: fonts.displayBold,
    fontSize: 40,
    lineHeight: 40,
    letterSpacing: 0.5,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
} satisfies Record<string, TextStyle>;

export const layout = {
  maxContentWidth: 1120,
  sidebarWidth: 268,
  mobileNavHeight: 64,
  topBarHeight: 58,
  desktopBreakpoint: 1024,
} as const;

export const motion = {
  quick: 120,
  base: 200,
  slow: 320,
} as const;
