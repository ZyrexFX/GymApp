import { StyleSheet, View } from 'react-native';

import { colors, radii } from '@/shared/theme/tokens';
import { AppText } from './AppText';

type Tone = 'neutral' | 'primary' | 'accent' | 'danger' | 'warning';

const tones: Record<Tone, { fg: string; bg: string; border: string }> = {
  neutral: { fg: colors.textMuted, bg: colors.surfaceSunken, border: colors.border },
  primary: { fg: colors.primarySoft, bg: '#3A2C22', border: 'rgba(249, 115, 22, 0.4)' },
  accent: { fg: colors.accentSoft, bg: '#173325', border: 'rgba(34, 197, 94, 0.4)' },
  danger: { fg: colors.dangerSoft, bg: '#3A2024', border: 'rgba(239, 68, 68, 0.4)' },
  warning: { fg: colors.warning, bg: '#3A3220', border: 'rgba(251, 191, 36, 0.4)' },
};

export function Badge({
  label,
  tone = 'neutral',
  icon,
}: {
  label: string;
  tone?: Tone;
  icon?: React.ReactNode;
}) {
  const palette = tones[tone];
  return (
    <View
      style={[
        styles.base,
        { backgroundColor: palette.bg, borderColor: palette.border },
      ]}
    >
      {icon}
      <AppText
        variant="tiny"
        style={[styles.label, { color: palette.fg }]}
        uppercase
      >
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
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.9,
    fontFamily: 'Barlow_600SemiBold',
  },
});
