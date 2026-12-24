import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';

import { useReduceMotion } from '@/shared/motion/ReduceMotionProvider';
import { colors, radii } from '@/shared/theme/tokens';
import { Icon } from '@/shared/ui/Icon';
import { Pressable } from '@/shared/ui/Pressable';

/**
 * Tombol centang set dengan animasi pegas dan denyut saat set ditandai selesai.
 * Ukurannya dipakai bersama oleh editor set dan player latihan agar konsisten.
 */
export function SetCheckButton({
  completed,
  onPress,
  accessibilityLabel,
  size = 62,
  pill = false,
  testID,
}: {
  completed: boolean;
  onPress: () => void;
  accessibilityLabel: string;
  size?: number;
  pill?: boolean;
  testID?: string;
}) {
  const { reduceMotion } = useReduceMotion();
  const [checkScale] = useState(() => new Animated.Value(1));
  const [iconScale] = useState(() => new Animated.Value(1));
  const [pulse] = useState(() => new Animated.Value(0));
  const wasCompleted = useRef(completed);
  const radius = pill ? radii.pill : radii.md;

  useEffect(() => {
    if (wasCompleted.current === completed) return;
    const becameComplete = completed;
    wasCompleted.current = becameComplete;

    if (reduceMotion || !becameComplete) {
      checkScale.stopAnimation();
      iconScale.stopAnimation();
      pulse.stopAnimation();
      checkScale.setValue(1);
      iconScale.setValue(1);
      pulse.setValue(0);
      return;
    }

    checkScale.setValue(0.82);
    iconScale.setValue(0.35);
    pulse.setValue(0);
    Animated.parallel([
      Animated.spring(checkScale, {
        toValue: 1,
        friction: 4,
        tension: 190,
        useNativeDriver: false,
      }),
      Animated.sequence([
        Animated.spring(iconScale, {
          toValue: 1.22,
          friction: 4,
          tension: 240,
          useNativeDriver: false,
        }),
        Animated.spring(iconScale, {
          toValue: 1,
          friction: 4,
          tension: 190,
          useNativeDriver: false,
        }),
      ]),
      Animated.timing(pulse, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
    ]).start();
  }, [checkScale, completed, iconScale, pulse, reduceMotion]);

  const pulseOpacity = pulse.interpolate({
    inputRange: [0, 0.16, 1],
    outputRange: [0, 0.85, 0],
  });
  const pulseScale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.86, 1],
  });

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: completed }}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      style={({ pressed }) => [
        styles.check,
        {
          width: size,
          height: size,
          borderRadius: radius,
        },
        pressed && styles.checkPressed,
      ]}
    >
      <Animated.View
        style={[
          styles.checkBox,
          {
            borderRadius: radius,
            transform: [{ scale: checkScale }],
          },
          completed && styles.checkBoxDone,
        ]}
      >
        <Animated.View style={{ transform: [{ scale: iconScale }] }}>
          <Icon
            name="check"
            size={Math.round(size * 0.39)}
            color={completed ? colors.onPrimary : colors.textDim}
            strokeWidth={2.8}
          />
        </Animated.View>
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.pulse,
          {
            width: size,
            height: size,
            borderRadius: radius,
            opacity: pulseOpacity,
            transform: [{ scale: pulseScale }],
          },
        ]}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  check: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkPressed: {
    backgroundColor: colors.surfaceRaised,
  },
  pulse: {
    position: 'absolute',
    borderWidth: 2.5,
    borderColor: colors.primarySoft,
  },
  checkBox: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: colors.surfaceRaised,
  },
  checkBoxDone: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
});
