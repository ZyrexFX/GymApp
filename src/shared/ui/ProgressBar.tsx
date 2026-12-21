import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { useReduceMotion } from '@/shared/motion/ReduceMotionProvider';
import { webTransition } from '@/shared/motion/transitions';
import { colors, motion, radii } from '@/shared/theme/tokens';

export function ProgressBar({
  value,
  height = 8,
  color = colors.primary,
  label,
  trackColor = colors.surfaceSunken,
  testID,
}: {
  value: number;
  height?: number;
  color?: string;
  trackColor?: string;
  label?: string;
  testID?: string;
}) {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  const percent = Math.round(clamped * 100);
  const { reduceMotion } = useReduceMotion();
  const [animated] = useState(() => new Animated.Value(reduceMotion ? clamped : 0));

  useEffect(() => {
    if (reduceMotion) {
      animated.stopAnimation();
      animated.setValue(clamped);
      return;
    }
    const animation = Animated.timing(animated, {
      toValue: clamped,
      duration: motion.value,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [animated, clamped, reduceMotion]);

  const width = animated.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
    extrapolate: 'clamp',
  });

  return (
    <View
      testID={testID}
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      style={[styles.track, { height, backgroundColor: trackColor, borderRadius: height / 2 }]}
    >
      <Animated.View
        style={[
          styles.fill,
          {
            width,
            height,
            backgroundColor: color,
            borderRadius: height / 2,
          },
          webTransition(['background-color'], motion.slow),
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    overflow: 'hidden',
    borderRadius: radii.pill,
  },
  fill: {
    overflow: 'hidden',
  },
});
