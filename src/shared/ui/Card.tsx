import { StyleSheet, View, type ViewProps } from 'react-native';

import { colors, radii, spacing } from '@/shared/theme/tokens';

type Props = ViewProps & {
  tone?: 'default' | 'sunken' | 'raised' | 'accent';
  padding?: keyof typeof spacing | 'none';
};

const backgrounds = {
  default: colors.surface,
  sunken: colors.surfaceSunken,
  raised: colors.surfaceRaised,
  accent: colors.limeSurfaceSoft,
};

export function Card({ tone = 'default', padding = 'lg', style, ...rest }: Props) {
  return (
    <View
      {...rest}
      style={[
        styles.base,
        { backgroundColor: backgrounds[tone] },
        padding !== 'none' ? { padding: spacing[padding] } : null,
        tone === 'accent' ? styles.accent : null,
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  base: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
  },
  accent: {
    borderColor: 'rgba(216, 251, 103, 0.28)',
  },
});
