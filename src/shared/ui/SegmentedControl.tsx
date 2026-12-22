import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { useReduceMotion } from '@/shared/motion/ReduceMotionProvider';
import { webTransition } from '@/shared/motion/transitions';
import { colors, motion, radii } from '@/shared/theme/tokens';
import { AppText } from './AppText';
import { Pressable } from './Pressable';
import { focusRing } from './styles';

type SegmentLayout = { x: number; y: number; width: number; height: number };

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
  const { reduceMotion } = useReduceMotion();
  const [layouts, setLayouts] = useState<Partial<Record<T, SegmentLayout>>>({});
  const selectedLayout = layouts[value];
  const [indicatorX] = useState(() => new Animated.Value(0));
  const [indicatorWidth] = useState(() => new Animated.Value(0));
  const settledRef = useRef(false);

  useEffect(() => {
    if (!selectedLayout) return;

    if (!settledRef.current || reduceMotion) {
      indicatorX.stopAnimation();
      indicatorWidth.stopAnimation();
      indicatorX.setValue(selectedLayout.x);
      indicatorWidth.setValue(selectedLayout.width);
      settledRef.current = true;
      return;
    }

    const animation = Animated.parallel([
      Animated.timing(indicatorX, {
        toValue: selectedLayout.x,
        duration: motion.slow,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.timing(indicatorWidth, {
        toValue: selectedLayout.width,
        duration: motion.slow,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [indicatorWidth, indicatorX, reduceMotion, selectedLayout]);

  const handleLayout = (optionValue: T, event: LayoutChangeEvent) => {
    const { x, y, width, height } = event.nativeEvent.layout;
    setLayouts((current) => {
      const previous = current[optionValue];
      if (
        previous &&
        previous.x === x &&
        previous.y === y &&
        previous.width === width &&
        previous.height === height
      ) {
        return current;
      }
      return { ...current, [optionValue]: { x, y, width, height } };
    });
  };

  return (
    <View
      style={[styles.track, fullWidth && styles.fullWidth, size === 'sm' && styles.trackSm]}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
    >
      <View style={styles.options}>
        {selectedLayout ? (
          <Animated.View
            pointerEvents="none"
            testID={testID ? `${testID}-pill` : undefined}
            style={[
              styles.indicator,
              {
                top: selectedLayout.y,
                height: selectedLayout.height,
                width: indicatorWidth,
                transform: [{ translateX: indicatorX }],
              },
            ]}
          />
        ) : null}
        {options.map((option) => (
          <Segment
            key={option.value}
            label={option.label}
            selected={value === option.value}
            onPress={() => onChange(option.value)}
            onLayout={(event) => handleLayout(option.value, event)}
            size={size}
            testID={testID ? `${testID}-${option.value}` : undefined}
          />
        ))}
      </View>
    </View>
  );
}

function Segment({
  label,
  selected,
  onPress,
  onLayout,
  size,
  testID,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  onLayout: (event: LayoutChangeEvent) => void;
  size: 'sm' | 'md';
  testID?: string;
}) {
  const [focused, setFocused] = useState(false);

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      onLayout={onLayout}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.segment,
        size === 'sm' && styles.segmentSm,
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
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
    padding: 4,
    alignSelf: 'flex-start',
  },
  trackSm: {
    padding: 3,
  },
  fullWidth: {
    alignSelf: 'stretch',
  },
  options: {
    position: 'relative',
    flexDirection: 'row',
    gap: 2,
  },
  indicator: {
    position: 'absolute',
    left: 0,
    zIndex: 0,
    borderRadius: radii.sm,
    backgroundColor: colors.primary,
  },
  segment: {
    position: 'relative',
    zIndex: 1,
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
  segmentPressed: {
    backgroundColor: colors.surfaceRaised,
  },
  selectedText: {
    color: colors.onPrimary,
  },
});
