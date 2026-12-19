import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatClock } from '@/shared/i18n/format';
import { colors, fonts, radii } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Icon } from '@/shared/ui/Icon';
import { workoutElapsedSeconds } from '../lib/player';

function currentMs(): number {
  return Date.now();
}

/** Chip durasi latihan yang berdetak tiap detik tanpa merender ulang seluruh kartu exercise. */
export function WorkoutTimerChip({
  startedAt,
  compact = false,
}: {
  startedAt?: string | null;
  compact?: boolean;
}) {
  const { t } = useI18n();
  const [now, setNow] = useState(() => currentMs());

  useEffect(() => {
    const timer = setInterval(() => setNow(currentMs()), 1000);
    return () => clearInterval(timer);
  }, []);

  const elapsedSeconds = workoutElapsedSeconds(startedAt, new Date(now));

  return (
    <View
      style={[styles.chip, compact && styles.chipCompact]}
      accessibilityLabel={t('training.active.timer')}
      accessibilityLiveRegion="polite"
      testID={compact ? 'sticky-workout-timer' : undefined}
    >
      <Icon name="timer" size={compact ? 13 : 14} color={colors.primary} strokeWidth={2.2} />
      <AppText style={[styles.text, compact && styles.textCompact]}>
        {formatClock(elapsedSeconds)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.bgDeep,
    borderWidth: 1,
    borderColor: 'rgba(216, 251, 103, 0.32)',
  },
  chipCompact: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    gap: 4,
  },
  text: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    lineHeight: 17,
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  textCompact: {
    fontSize: 12,
    lineHeight: 16,
  },
});
