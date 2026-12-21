import { useEffect, useState } from 'react';
import { Animated, Easing } from 'react-native';

import { motion } from '@/shared/theme/tokens';
import { useReduceMotion } from './ReduceMotionProvider';

type Options = {
  duration?: number;
  /** Animate from zero when the component first mounts. */
  animateOnMount?: boolean;
  /** Decimal precision shown while the value is counting. */
  decimals?: number;
};

/**
 * Smoothly tweens a number when its target changes. Intermediate frames are
 * rounded to `decimals`, and the settled value is always the exact target so
 * formatting never changes at rest. Respects the reduce-motion preference.
 */
export function useAnimatedNumber(
  target: number,
  { duration = motion.value, animateOnMount = true, decimals = 0 }: Options = {},
): number {
  const { reduceMotion } = useReduceMotion();
  const safeTarget = Number.isFinite(target) ? target : 0;
  const factor = 10 ** Math.max(0, decimals);

  const [animated] = useState(
    () => new Animated.Value(reduceMotion || !animateOnMount ? safeTarget : 0),
  );
  const [display, setDisplay] = useState(() => (reduceMotion || !animateOnMount ? safeTarget : 0));

  useEffect(() => {
    if (reduceMotion) {
      animated.stopAnimation();
      animated.setValue(safeTarget);
      setDisplay(safeTarget);
      return;
    }

    const listenerId = animated.addListener(({ value }) => {
      const rounded = Math.round(value * factor) / factor;
      setDisplay((current) => (current === rounded ? current : rounded));
    });
    const animation = Animated.timing(animated, {
      toValue: safeTarget,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start(({ finished }) => {
      if (finished) setDisplay(safeTarget);
    });

    return () => {
      animated.removeListener(listenerId);
      animation.stop();
    };
  }, [animated, decimals, duration, factor, reduceMotion, safeTarget]);

  return display;
}
