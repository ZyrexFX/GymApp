import { StyleSheet, View } from 'react-native';
import { Icon } from '@/shared/ui/Icon';
import { useState, type ReactNode } from 'react';

import { webTransition } from '@/shared/motion/transitions';
import { colors, motion, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from './AppText';
import { Pressable } from './Pressable';
import { focusRing } from './styles';

export function Checkbox({
  checked,
  onChange,
  label,
  description,
  error,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  error?: string;
  children?: ReactNode;
}) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={() => onChange(!checked)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        aria-checked={checked}
        accessibilityLabel={label}
        accessibilityHint={description}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={({ pressed }) => [styles.row, pressed && styles.pressed, focused ? focusRing : null]}
      >
        <View
          style={[
            styles.box,
            checked && styles.boxChecked,
            error && styles.boxError,
            webTransition(['background-color', 'border-color', 'transform'], motion.base),
          ]}
        >
          {checked ? (
            <Icon name="check" size={15} color={colors.onPrimary} strokeWidth={3} />
          ) : null}
        </View>
        <View style={styles.text}>
          <AppText variant="small" style={styles.label}>
            {label}
          </AppText>
          {description ? <AppText variant="tiny">{description}</AppText> : null}
        </View>
      </Pressable>
      {children}
      {error ? (
        <View style={styles.messageRow} accessibilityLiveRegion="polite">
          <Icon name="alert-circle" size={14} color={colors.dangerSoft} strokeWidth={2} />
          <AppText variant="tiny" style={styles.errorText}>
            {error}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    minHeight: 44,
    paddingVertical: 6,
    borderRadius: radii.sm,
  },
  pressed: {
    opacity: 0.86,
  },
  box: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceSunken,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  boxChecked: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  boxError: {
    borderColor: colors.danger,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  label: {
    lineHeight: 21,
  },
  messageRow: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'flex-start',
  },
  errorText: {
    color: colors.dangerSoft,
    flex: 1,
  },
});
