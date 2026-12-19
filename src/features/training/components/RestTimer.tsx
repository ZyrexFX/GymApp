import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, fonts, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Icon } from '@/shared/ui/Icon';
import { ProgressBar } from '@/shared/ui/ProgressBar';

function clock(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

export function RestTimer({
  seconds,
  total,
  onAdd,
  onSubtract,
  onSkip,
}: {
  seconds: number;
  total: number;
  onAdd: () => void;
  onSubtract: () => void;
  onSkip: () => void;
}) {
  const { t } = useI18n();
  const safeTotal = Math.max(1, total);

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={styles.icon}>
          <Icon name="timer" size={18} color={colors.primary} strokeWidth={2} />
        </View>
        <View style={styles.text}>
          <AppText variant="eyebrow" tone="primary">
            {t('training.player.restRunning')}
          </AppText>
          <AppText style={styles.clock}>
            {t('training.player.restClock', {
              time: clock(seconds),
              total: clock(safeTotal),
            })}
          </AppText>
        </View>
        <View style={styles.actions}>
          <Button
            label={t('training.player.restSubtract')}
            variant="ghost"
            size="sm"
            onPress={onSubtract}
            testID="rest-subtract"
          />
          <Button
            label={t('training.player.restAdd')}
            variant="ghost"
            size="sm"
            onPress={onAdd}
            testID="rest-add"
          />
          <Button
            label={t('training.player.restSkip')}
            variant="secondary"
            size="sm"
            onPress={onSkip}
            testID="rest-skip"
          />
        </View>
      </View>
      <ProgressBar value={seconds / safeTotal} height={6} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: 'rgba(216, 251, 103, 0.24)',
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  icon: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
    backgroundColor: colors.limeSurface,
  },
  text: {
    flex: 1,
    minWidth: 120,
    gap: 1,
  },
  clock: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 22,
    lineHeight: 26,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
});
