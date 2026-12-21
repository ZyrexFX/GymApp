import { StyleSheet, View } from 'react-native';
import { useState } from 'react';

import { webTransition } from '@/shared/motion/transitions';
import { colors, motion, radii } from '@/shared/theme/tokens';
import { AppText } from './AppText';
import { Pressable } from './Pressable';
import { focusRing } from './styles';

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
  size = 'md',
  fullWidth = false,
  testID,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label?: string;
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  testID?: string;
}) {
  return (
    <View
      style={[styles.track, fullWidth && styles.fullWidth, size === 'sm' && styles.trackSm]}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
    >
      {options.map((option) => (
        <Segment
          key={option.value}
          label={option.label}
          selected={value === option.value}
          onPress={() => onChange(option.value)}
          size={size}
          testID={testID ? `${testID}-${option.value}` : undefined}
        />
      ))}
    </View>
  );
}

function Segment({
  label,
  selected,
  onPress,
  size,
  testID,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  size: 'sm' | 'md';
  testID?: string;
}) {
  const [focused, setFocused] = useState(false);

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.segment,
        size === 'sm' && styles.segmentSm,
        selected && styles.segmentSelected,
        pressed && !selected && styles.segmentPressed,
        focused ? focusRing : null,
      ]}
    >
      <AppText
        variant={size === 'sm' ? 'tiny' : 'smallStrong'}
        style={[selected ? styles.selectedText : null, webTransition(['color'], motion.base)]}
        numberOfLines={1}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    gap: 2,
    padding: 4,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
    alignSelf: 'flex-start',
  },
  trackSm: {
    padding: 3,
  },
  fullWidth: {
    alignSelf: 'stretch',
  },
  segment: {
    flexGrow: 1,
    minHeight: 40,
    minWidth: 74,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
  },
  segmentSm: {
    minHeight: 32,
    minWidth: 52,
    paddingHorizontal: 10,
  },
  segmentSelected: {
    backgroundColor: colors.primary,
  },
  segmentPressed: {
    backgroundColor: colors.surfaceRaised,
  },
  selectedText: {
    color: colors.onPrimary,
  },
});
