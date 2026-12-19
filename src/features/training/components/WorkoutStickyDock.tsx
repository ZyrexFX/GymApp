import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, fonts, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Icon } from '@/shared/ui/Icon';
import { restSecondsRemaining, type RestState } from '../lib/player';
import { WorkoutTimerChip } from './WorkoutTimerChip';

function currentMs(): number {
  return Date.now();
}

function clock(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

function DockRestTimer({
  rest,
  onAdd,
  onSubtract,
  onSkip,
  onExpire,
}: {
  rest: RestState;
  onAdd: () => void;
  onSubtract: () => void;
  onSkip: () => void;
  onExpire: () => void;
}) {
  const { t } = useI18n();
  const [now, setNow] = useState(() => currentMs());

  useEffect(() => {
    setNow(currentMs());
    const timer = setInterval(() => setNow(currentMs()), 1000);
    return () => clearInterval(timer);
  }, [rest.endsAt]);

  const seconds = restSecondsRemaining(rest, now);

  useEffect(() => {
    if (seconds <= 0) onExpire();
  }, [seconds, onExpire]);

  return (
    <View style={styles.restGroup} testID="sticky-rest-timer">
      <View
        style={styles.restClock}
        accessibilityLabel={t('training.player.restRunning')}
        accessibilityLiveRegion="polite"
      >
        <Icon name="timer" size={13} color={colors.primary} strokeWidth={2.2} />
        <AppText style={styles.restClockText}>{clock(seconds)}</AppText>
      </View>
      <Pressable
        onPress={onSubtract}
        accessibilityRole="button"
        accessibilityLabel={t('training.player.restSubtract')}
        testID="sticky-rest-subtract"
        hitSlop={6}
        style={({ pressed }) => [styles.control, pressed && styles.controlPressed]}
      >
        <AppText style={styles.controlText}>−15s</AppText>
      </Pressable>
      <Pressable
        onPress={onAdd}
        accessibilityRole="button"
        accessibilityLabel={t('training.player.restAdd')}
        testID="sticky-rest-add"
        hitSlop={6}
        style={({ pressed }) => [styles.control, pressed && styles.controlPressed]}
      >
        <AppText style={styles.controlText}>+15s</AppText>
      </Pressable>
      <Pressable
        onPress={onSkip}
        accessibilityRole="button"
        accessibilityLabel={t('training.player.restSkip')}
        testID="sticky-rest-skip"
        hitSlop={6}
        style={({ pressed }) => [styles.skip, pressed && styles.controlPressed]}
      >
        <AppText style={styles.skipText}>{t('training.player.restSkip')}</AppText>
      </Pressable>
    </View>
  );
}

/**
 * Dock ringkas yang turun dari atas saat timer di dalam konten mulai tertutup
 * scroll. Timer latihan tetap tampil; timer istirahat ikut beserta kontrolnya.
 */
export function WorkoutStickyDock({
  visible,
  startedAt,
  rest,
  onRestAdd,
  onRestSubtract,
  onRestSkip,
  onRestExpire,
}: {
  visible: boolean;
  startedAt?: string | null;
  rest: RestState | null;
  onRestAdd: () => void;
  onRestSubtract: () => void;
  onRestSkip: () => void;
  onRestExpire: () => void;
}) {
  const [progress] = useState(() => new Animated.Value(visible ? 1 : 0));
  const [mounted, setMounted] = useState(visible);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      const animation = Animated.timing(progress, {
        toValue: 1,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      });
      animation.start();
      return () => animation.stop();
    }

    const animation = Animated.timing(progress, {
      toValue: 0,
      duration: 140,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start(({ finished }) => {
      if (finished) setMounted(false);
    });
    return () => animation.stop();
  }, [progress, visible]);

  if (!mounted) return null;

  return (
    <Animated.View
      testID="workout-timer-dock"
      pointerEvents={visible ? 'auto' : 'none'}
      style={[
        styles.dock,
        {
          opacity: progress,
          transform: [
            {
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [-18, 0],
              }),
            },
            {
              scale: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [0.97, 1],
              }),
            },
          ],
        },
      ]}
    >
      <WorkoutTimerChip startedAt={startedAt} compact />
      {rest ? (
        <DockRestTimer
          rest={rest}
          onAdd={onRestAdd}
          onSubtract={onRestSubtract}
          onSkip={onRestSkip}
          onExpire={onRestExpire}
        />
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  dock: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(216, 251, 103, 0.4)',
    backgroundColor: colors.surfaceRaised,
  },
  restGroup: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: 6,
  },
  restClock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.bgDeep,
    borderWidth: 1,
    borderColor: 'rgba(216, 251, 103, 0.24)',
  },
  restClockText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    lineHeight: 16,
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  control: {
    minHeight: 28,
    paddingHorizontal: 7,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceSunken,
  },
  controlPressed: {
    backgroundColor: colors.surface,
  },
  controlText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    lineHeight: 14,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  skip: {
    minHeight: 28,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  skipText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    lineHeight: 14,
    color: colors.textMuted,
  },
});
