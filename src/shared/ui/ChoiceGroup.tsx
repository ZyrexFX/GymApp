import { StyleSheet, View } from 'react-native';
import { Icon } from '@/shared/ui/Icon';
import { useState, type ReactNode } from 'react';

import { webTransition } from '@/shared/motion/transitions';
import { colors, motion, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from './AppText';
import { Pressable } from './Pressable';
import { focusRing } from './styles';

export type ChoiceOption = {
  value: string;
  label: string;
  description?: string;
  icon?: ReactNode;
};

export function ChoiceGroup({
  label,
  options,
  value,
  onChange,
  error,
  hint,
}: {
  label?: string;
  options: ChoiceOption[];
  value: string | null;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
}) {
  return (
    <View style={styles.group} accessibilityRole="radiogroup">
      {label ? <AppText variant="smallStrong">{label}</AppText> : null}
      <View style={styles.options}>
        {options.map((option) => (
          <ChoiceRow
            key={option.value}
            option={option}
            selected={value === option.value}
            onPress={() => onChange(option.value)}
          />
        ))}
      </View>
      {error ? (
        <View style={styles.messageRow} accessibilityLiveRegion="polite">
          <Icon name="alert-circle" size={14} color={colors.dangerSoft} strokeWidth={2} />
          <AppText variant="tiny" style={styles.errorText}>
            {error}
          </AppText>
        </View>
      ) : hint ? (
        <AppText variant="tiny">{hint}</AppText>
      ) : null}
    </View>
  );
}

function ChoiceRow({
  option,
  selected,
  onPress,
}: {
  option: ChoiceOption;
  selected: boolean;
  onPress: () => void;
}) {
  const [focused, setFocused] = useState(false);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={option.label}
      accessibilityHint={option.description}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.option,
        selected && styles.optionSelected,
        pressed && !selected && styles.optionPressed,
        focused ? focusRing : null,
      ]}
    >
      {option.icon ? <View style={styles.iconBox}>{option.icon}</View> : null}
      <View style={styles.optionText}>
        <AppText variant="smallStrong" style={styles.optionLabel}>
          {option.label}
        </AppText>
        {option.description ? (
          <AppText variant="tiny" style={styles.optionDescription}>
            {option.description}
          </AppText>
        ) : null}
      </View>
      <View
        style={[
          styles.radio,
          selected && styles.radioSelected,
          webTransition(['background-color', 'border-color', 'transform'], motion.base),
        ]}
      >
        {selected ? <Icon name="check" size={13} color={colors.onPrimary} strokeWidth={3} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: spacing.xs,
  },
  options: {
    gap: 8,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 60,
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
  },
  optionSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.limeSurfaceSoft,
  },
  optionPressed: {
    backgroundColor: colors.surfaceRaised,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: {
    flex: 1,
    gap: 2,
  },
  optionLabel: {
    lineHeight: 20,
  },
  optionDescription: {
    lineHeight: 18,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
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
