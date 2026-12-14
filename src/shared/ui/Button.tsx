import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useState, type ReactNode } from 'react';

import { colors, radii, type } from '@/shared/theme/tokens';
import { AppText } from './AppText';
import { focusRing } from './styles';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'md' | 'sm';

type Props = {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  iconRight?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  accessibilityHint?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

const backgrounds: Record<Variant, string> = {
  primary: colors.primary,
  secondary: colors.surfaceRaised,
  ghost: 'transparent',
  danger: colors.danger,
};

const pressedBackgrounds: Record<Variant, string> = {
  primary: colors.primarySoft,
  secondary: colors.border,
  ghost: colors.surfaceSunken,
  danger: colors.dangerSoft,
};

const textColors: Record<Variant, string> = {
  primary: colors.onPrimary,
  secondary: colors.text,
  ghost: colors.textMuted,
  danger: colors.bgDeep,
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  loading = false,
  disabled = false,
  fullWidth = false,
  accessibilityHint,
  testID,
  style,
}: Props) {
  const [focused, setFocused] = useState(false);
  const isDisabled = disabled || loading;
  const textColor = isDisabled ? colors.textDim : textColors[variant];

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.base,
        size === 'sm' ? styles.sm : styles.md,
        fullWidth && styles.fullWidth,
        {
          backgroundColor: isDisabled
            ? variant === 'ghost'
              ? 'transparent'
              : colors.surfaceSunken
            : pressed
              ? pressedBackgrounds[variant]
              : backgrounds[variant],
        },
        variant !== 'ghost' && !isDisabled ? styles.border : null,
        variant === 'ghost' ? styles.ghost : null,
        focused ? focusRing : null,
        isDisabled ? styles.disabled : null,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'primary' ? colors.onPrimary : colors.textMuted}
        />
      ) : icon ? (
        <View style={styles.icon}>{icon}</View>
      ) : null}
      <AppText
        variant="button"
        style={[
          type.button,
          { color: textColor },
          size === 'sm' ? styles.smText : null,
        ]}
        numberOfLines={1}
      >
        {label}
      </AppText>
      {iconRight && !loading ? <View style={styles.icon}>{iconRight}</View> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: radii.md,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  md: {
    minHeight: 52,
    paddingVertical: 14,
  },
  sm: {
    minHeight: 44,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  smText: {
    fontSize: 15,
  },
  fullWidth: {
    width: '100%',
  },
  border: {
    borderColor: 'rgba(248, 250, 252, 0.08)',
  },
  ghost: {
    borderColor: 'transparent',
  },
  disabled: {
    opacity: 0.7,
  },
  icon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export const buttonStyles = StyleSheet.create({
  outline: {
    borderWidth: 1,
    borderColor: colors.border,
  } satisfies ViewStyle,
});
