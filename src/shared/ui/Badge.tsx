import { StyleSheet, View } from 'react-native';

import { colors, fonts, radii } from '@/shared/theme/tokens';
import { AppText } from './AppText';

type Tone = 'neutral' | 'primary' | 'accent' | 'danger' | 'warning';

const tones: Record<Tone, { fg: string; bg: string; border: string }> = {
  neutral: { fg: colors.textMuted, bg: colors.surfaceSunken, border: colors.border },
  primary: {
    fg: colors.primary,
    bg: colors.limeSurface,
    border: 'rgba(216, 251, 103, 0.28)',
  },
  accent: { fg: colors.accentSoft, bg: '#1D2E1B', border: 'rgba(155, 224, 126, 0.32)' },
  danger: { fg: colors.dangerSoft, bg: colors.dangerSurface, border: 'rgba(248, 113, 113, 0.34)' },
  warning: { fg: colors.warning, bg: colors.warningSurface, border: 'rgba(255, 209, 135, 0.34)' },
};

export function Badge({
  label,
  tone = 'neutral',
  icon,
  color,
}: {
  label: string;
  tone?: Tone;
  icon?: React.ReactNode;
  /** Optional foreground/border accent for dynamic rank colors. */
  color?: string;
}) {
  const palette = color ? { fg: color, bg: colors.surfaceSunken, border: color } : tones[tone];
  return (
    <View style={[styles.base, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      {icon}
      <AppText variant="tiny" style={[styles.label, { color: palette.fg }]} uppercase>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  label: {
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.6,
    fontFamily: fonts.bodySemiBold,
  },
});
