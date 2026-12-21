import { forwardRef, type ComponentProps, type ComponentRef } from 'react';
import {
  Platform,
  Pressable as RNPressable,
  type PressableProps,
  type PressableStateCallbackType,
  type ViewStyle,
} from 'react-native';

import { useReduceMotion } from '@/shared/motion/ReduceMotionProvider';
import { webTransition } from '@/shared/motion/transitions';
import { motion } from '@/shared/theme/tokens';

type WebPressState = PressableStateCallbackType & {
  hovered?: boolean;
  focused?: boolean;
};

export type MotionPressableProps = PressableProps & {
  /** Scale applied while pressed on web. Set to 1 to disable the press scale. */
  motionScale?: number;
  /** Subtle hover lift on pointer devices (web only). */
  motionHover?: boolean;
};

const motionTransition = webTransition(
  ['background-color', 'border-color', 'color', 'opacity', 'transform', 'box-shadow'],
  motion.base,
);
const noTransition =
  Platform.OS === 'web' ? ({ transitionDuration: '0ms' } as unknown as ViewStyle) : null;
// Tells the global stylesheet that this Pressable handles its own press/hover
// scale, so the CSS `:active` fallback does not double-apply.
const managedScaleProps =
  Platform.OS === 'web'
    ? ({ dataSet: { physiqNoScale: 'true' } } as unknown as Partial<
        ComponentProps<typeof RNPressable>
      >)
    : null;

/**
 * Drop-in Pressable with consistent micro-interactions: a soft press scale,
 * pointer hover lift, and CSS transitions for colour changes on web. The
 * reduce-motion preference disables the motion while keeping pressed feedback.
 */
export const Pressable = forwardRef<ComponentRef<typeof RNPressable>, MotionPressableProps>(
  function Pressable({ style, disabled, motionScale = 0.975, motionHover = true, ...rest }, ref) {
    const { reduceMotion } = useReduceMotion();
    const animate = Platform.OS === 'web' && !reduceMotion && !disabled;

    return (
      <RNPressable
        ref={ref}
        disabled={disabled}
        {...managedScaleProps}
        {...rest}
        style={(state) => {
          const resolved = typeof style === 'function' ? style(state) : style;
          if (!animate) return [resolved, reduceMotion ? noTransition : null];

          const webState = state as WebPressState;
          const pressed = webState.pressed;
          const hovered = Boolean(webState.hovered) && motionHover;
          if (!pressed && !hovered) return [resolved, motionTransition];

          const scale = pressed ? motionScale : 1 + (1 - motionScale) * 0.35;
          return [
            resolved,
            motionTransition,
            {
              transform: [{ translateY: hovered && !pressed ? -1 : 0 }, { scale }],
            },
          ];
        }}
      />
    );
  },
);
