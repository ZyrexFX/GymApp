import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  PanResponder,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useReduceMotion } from '@/shared/motion/ReduceMotionProvider';
import { colors, fonts, motion, radii } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Icon } from '@/shared/ui/Icon';
import { Pressable } from '@/shared/ui/Pressable';

const ACTION_WIDTH = 82;
const OPEN_THRESHOLD = 34;

function clampOffset(value: number): number {
  return Math.max(-ACTION_WIDTH, Math.min(0, value));
}

/**
 * Baris yang bisa digeser ke kiri untuk membuka aksi hapus.
 * Aksi tetap tersedia lewat tombol di bawah lapisan depan dan accessibility action.
 */
export function SwipeableRow({
  children,
  actionLabel,
  onRemove,
  enabled = true,
  backgroundColor = colors.surface,
  borderRadius = radii.md,
  style,
  testID,
  actionTestID,
}: {
  children: React.ReactNode;
  actionLabel: string;
  onRemove: () => void;
  enabled?: boolean;
  backgroundColor?: string;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  actionTestID?: string;
}) {
  const { reduceMotion } = useReduceMotion();
  const [translateX] = useState(() => new Animated.Value(0));
  const [panHandlers, setPanHandlers] = useState<
    ReturnType<typeof PanResponder.create>['panHandlers'] | null
  >(null);
  const openRef = useRef(false);
  const startRef = useRef(0);
  const reduceMotionRef = useRef(reduceMotion);
  const enabledRef = useRef(enabled);
  const removeRef = useRef(onRemove);

  useEffect(() => {
    reduceMotionRef.current = reduceMotion;
  }, [reduceMotion]);

  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  useEffect(() => {
    removeRef.current = onRemove;
  }, [onRemove]);

  useEffect(() => {
    if (enabled) return;
    openRef.current = false;
    translateX.stopAnimation();
    translateX.setValue(0);
  }, [enabled, translateX]);

  const settle = useCallback(
    (open: boolean) => {
      openRef.current = open;
      translateX.stopAnimation();
      if (reduceMotionRef.current) {
        translateX.setValue(open ? -ACTION_WIDTH : 0);
        return;
      }
      Animated.timing(translateX, {
        toValue: open ? -ACTION_WIDTH : 0,
        duration: motion.base,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start();
    },
    [translateX],
  );

  useEffect(() => {
    const responder = PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_event, gesture) => {
        if (!enabledRef.current) return false;
        if (Math.abs(gesture.dx) < 8 || Math.abs(gesture.dx) <= Math.abs(gesture.dy) * 1.2) {
          return false;
        }
        return gesture.dx < 0 || openRef.current;
      },
      onPanResponderGrant: () => {
        translateX.stopAnimation((value) => {
          startRef.current = clampOffset(value);
          translateX.setValue(startRef.current);
        });
      },
      onPanResponderMove: (_event, gesture) => {
        translateX.setValue(clampOffset(startRef.current + gesture.dx));
      },
      onPanResponderRelease: (_event, gesture) => {
        const current = clampOffset(startRef.current + gesture.dx);
        const shouldOpen = openRef.current
          ? !(current > -ACTION_WIDTH + OPEN_THRESHOLD || gesture.vx > 0.35)
          : current < -OPEN_THRESHOLD || gesture.vx < -0.5;
        settle(shouldOpen);
      },
      onPanResponderTerminate: () => {
        settle(openRef.current);
      },
    });
    setPanHandlers(responder.panHandlers);
    return () => setPanHandlers(null);
  }, [settle, translateX]);

  const deleteLabel = actionLabel;

  return (
    <View
      testID={testID}
      style={[styles.container, { borderRadius }, style]}
      accessibilityActions={enabled ? [{ name: 'delete', label: deleteLabel }] : undefined}
      onAccessibilityAction={(event) => {
        if (!enabled || event.nativeEvent.actionName !== 'delete') return;
        removeRef.current();
      }}
    >
      {enabled ? (
        <Pressable
          onPress={() => {
            settle(false);
            removeRef.current();
          }}
          accessibilityRole="button"
          accessibilityLabel={deleteLabel}
          testID={actionTestID}
          style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
        >
          <Icon name="trash" size={17} color={colors.dangerSoft} strokeWidth={2.1} />
          <AppText style={styles.actionText} numberOfLines={1}>
            {deleteLabel}
          </AppText>
        </Pressable>
      ) : null}
      <Animated.View
        {...(panHandlers ?? {})}
        style={[
          styles.foreground,
          {
            borderRadius,
            backgroundColor,
            transform: [{ translateX }],
          },
        ]}
      >
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
  action: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    width: ACTION_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    backgroundColor: colors.dangerSurface,
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(248, 113, 113, 0.34)',
  },
  actionPressed: {
    opacity: 0.82,
  },
  actionText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    lineHeight: 13,
    color: colors.dangerSoft,
  },
  foreground: {
    width: '100%',
  },
});
