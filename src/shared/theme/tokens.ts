import type { TextStyle } from 'react-native';

/**
 * Token desain Physiq.
 * Palet "Strive": latar arang gelap, aksen limau, teks gading.
 * Seluruh teks memakai Archivo.
 * Semua layar memakai token ini; jangan menulis hex langsung di komponen.
 */
export const colors = {
  bg: '#131618',
  bgDeep: '#0F1213',
  bgGlow: '#181C1D',
  surface: '#1F2326',
  surfaceRaised: '#2A2D31',
  surfaceSunken: '#181C1D',
  text: '#F4F4ED',
  textMuted: '#ACB3AC',
  textDim: '#7C837C',
  primary: '#D8FB67',
  primarySoft: '#E8FFA0',
  primaryDeep: '#B4D94A',
  onPrimary: '#131618',
  accent: '#9BE07E',
  accentSoft: '#C3F0B4',
  onAccent: '#0C1F0A',
  danger: '#F87171',
  dangerSoft: '#FCA5A5',
  warning: '#FFD187',
  macroProtein: '#8FB8FF',
  macroCarbs: '#C8A6FF',
  macroFat: '#FFD187',
  border: '#2A2D31',
  borderStrong: '#3A3F43',
  heroDotIdle: '#4A5348',
  focus: '#D8FB67',
  overlay: 'rgba(9, 11, 12, 0.78)',
  transparent: 'transparent',
  limeSurface: '#2F3B23',
  limeSurfaceSoft: '#232B21',
  expSurface: '#232B21',
  expBorder: '#38462A',
  proteinSurface: '#1C2A20',
  proteinBorder: '#2C5136',
  gold: '#FFD187',
  goldSurface: '#362D21',
  dangerSurface: '#3A2024',
  warningSurface: '#3A3220',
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
  display: 'Archivo_800ExtraBold',
  displaySemi: 'Archivo_600SemiBold',
  displayBold: 'Archivo_700Bold',
  body: 'Archivo_400Regular',
  bodyMedium: 'Archivo_500Medium',
  bodySemiBold: 'Archivo_600SemiBold',
  bodyBold: 'Archivo_700Bold',
} as const;

export const type = {
  display: {
    fontFamily: fonts.display,
    fontSize: 44,
    lineHeight: 46,
    letterSpacing: -1.3,
    color: colors.text,
  },
  h1: {
    fontFamily: fonts.display,
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: -1,
    color: colors.text,
  },
  h2: {
    fontFamily: fonts.display,
    fontSize: 26,
    lineHeight: 30,
    letterSpacing: -0.6,
    color: colors.text,
  },
  h3: {
    fontFamily: fonts.displaySemi,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.2,
    color: colors.text,
  },
  body: {
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 23,
    color: colors.text,
  },
  bodyStrong: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    lineHeight: 23,
    color: colors.text,
  },
  small: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 20,
    color: colors.textMuted,
  },
  smallStrong: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    lineHeight: 20,
    color: colors.text,
  },
  tiny: {
    fontFamily: fonts.bodyMedium,
    fontSize: 11,
    lineHeight: 16,
    color: colors.textDim,
  },
  eyebrow: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    color: colors.primary,
  },
  button: {
    fontFamily: fonts.bodyBold,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: 0.1,
  },
  numeric: {
    fontFamily: fonts.bodyBold,
    fontSize: 32,
    lineHeight: 34,
    letterSpacing: -0.8,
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
  value: 720,
} as const;
