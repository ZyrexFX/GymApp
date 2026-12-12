import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useState } from 'react';

import { AppText } from '@/shared/ui/AppText';
import { storeColors, storeFocusRing, storeType } from '../lib/storeTheme';

type Variant = 'buy' | 'secondary' | 'ghost';

const textColors: Record<Variant, string> = {
  buy: storeColors.buyText,
  secondary: storeColors.heading,
  ghost: storeColors.muted,
};

export function StoreActionButton({
  label,
  onPress,
  accessibilityLabel,
  variant = 'buy',
  loading = false,
  disabled = false,
  fullWidth = false,
  style,
}: {
  label: string;
  onPress?: () => void;
  accessibilityLabel?: string;
  variant?: Variant;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const [focused, setFocused] = useState(false);
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.base,
        variant === 'buy' && styles.buy,
        variant === 'secondary' && styles.secondary,
        variant === 'ghost' && styles.ghost,
        pressed && !isDisabled && variant === 'buy' && styles.buyPressed,
        pressed && !isDisabled && variant === 'secondary' && styles.secondaryPressed,
        isDisabled && variant !== 'ghost' && styles.disabled,
        fullWidth && styles.fullWidth,
        focused ? storeFocusRing : null,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={storeColors.accent} />
      ) : (
        <AppText
          style={[
            storeType.button,
            {
              color: isDisabled ? storeColors.disabledText : textColors[variant],
            },
          ]}
          numberOfLines={1}
        >
          {label}
        </AppText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 44,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: 'transparent',
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  buy: {
    backgroundColor: storeColors.buy,
    borderColor: storeColors.buyBorder,
  },
  buyPressed: {
    backgroundColor: storeColors.buyPressed,
  },
  secondary: {
    backgroundColor: storeColors.raised,
    borderColor: storeColors.cardBorder,
  },
  secondaryPressed: {
    backgroundColor: storeColors.cardBorder,
  },
  ghost: {
    backgroundColor: 'transparent',
  },
  disabled: {
    backgroundColor: storeColors.disabled,
    borderColor: 'transparent',
  },
  fullWidth: {
    width: '100%',
  },
});
