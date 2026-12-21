import { Platform, type TextStyle, type ViewStyle } from 'react-native';

import { motion } from '@/shared/theme/tokens';

export const MOTION_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

type TransitionStyle = ViewStyle | TextStyle;

/**
 * Web-only CSS transition style. React Native ignores these keys on native,
 * where the helpers return `null`, so components stay safe on both platforms.
 */
export function webTransition<T extends TransitionStyle = ViewStyle>(
  properties: readonly string[] = [
    'background-color',
    'border-color',
    'color',
    'opacity',
    'transform',
    'box-shadow',
  ],
  duration: number = motion.base,
): T | null {
  if (Platform.OS !== 'web') return null;
  return {
    transitionProperty: properties.join(', '),
    transitionDuration: `${duration}ms`,
    transitionTimingFunction: MOTION_EASE,
  } as unknown as T;
}
