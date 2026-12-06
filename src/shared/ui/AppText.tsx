import { Text, type TextProps, type TextStyle } from 'react-native';

import { colors, type } from '@/shared/theme/tokens';

type Variant = keyof typeof type;

type Tone =
  | 'default'
  | 'muted'
  | 'dim'
  | 'primary'
  | 'primarySoft'
  | 'accent'
  | 'danger'
  | 'onPrimary'
  | 'inherit';

const toneColors: Record<Tone, string | undefined> = {
  default: colors.text,
  muted: colors.textMuted,
  dim: colors.textDim,
  primary: colors.primary,
  primarySoft: colors.primarySoft,
  accent: colors.accent,
  danger: colors.dangerSoft,
  onPrimary: colors.onPrimary,
  inherit: undefined,
};

export type AppTextProps = TextProps & {
  variant?: Variant;
  tone?: Tone;
  align?: TextStyle['textAlign'];
  uppercase?: boolean;
};

export function AppText({
  variant = 'body',
  tone = 'default',
  align,
  uppercase,
  style,
  ...rest
}: AppTextProps) {
  return (
    <Text
      {...rest}
      style={[
        type[variant],
        toneColors[tone] ? { color: toneColors[tone] } : null,
        align ? { textAlign: align } : null,
        uppercase ? { textTransform: 'uppercase' } : null,
        style,
      ]}
    />
  );
}
