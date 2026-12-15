import { StyleSheet, View } from 'react-native';

import { macroRatio } from '@/features/nutrition/lib/diary';
import type { DayTotals, SavedNutritionTarget } from '@/features/nutrition/types';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatNumber } from '@/shared/i18n/format';
import { colors, fonts, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Icon } from '@/shared/ui/Icon';
import { ProgressBar } from '@/shared/ui/ProgressBar';

export function NutritionTodayCard({
  target,
  totals,
  hideCalories,
  loading,
  onOpen,
}: {
  target: SavedNutritionTarget | null;
  totals: DayTotals;
  hideCalories: boolean;
  loading: boolean;
  onOpen: () => void;
}) {
  const { t, locale } = useI18n();

  if (!target) {
    return (
      <Card style={styles.card}>
        <AppText variant="h3">{t('home.nutrition.title')}</AppText>
        <AppText variant="small" tone="muted">
          {loading ? t('common.loading') : t('home.nutrition.noTargetBody')}
        </AppText>
        <Button
          label={t('home.nutrition.setTarget')}
          variant="secondary"
          size="sm"
          onPress={onOpen}
          icon={<Icon name="target" size={16} color={colors.text} strokeWidth={2} />}
        />
      </Card>
    );
  }

  const ratio = macroRatio(totals.kcal, target.caloriesKcal);
  const percent = Math.round(ratio * 100);
  const remaining = Math.max(0, target.caloriesKcal - totals.kcal);
  const over = Math.max(0, totals.kcal - target.caloriesKcal);
  const isOver = totals.kcal > target.caloriesKcal;

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <AppText variant="h3">{t('home.nutrition.title')}</AppText>
        <AppText variant="tiny" tone={isOver ? 'danger' : 'dim'}>
          {isOver
            ? t('home.nutrition.overLabel', { percent })
            : t('home.nutrition.percentLabel', { percent })}
        </AppText>
      </View>

      <AppText style={styles.value}>
        {hideCalories
          ? t('home.nutrition.hidden')
          : t('home.nutrition.value', {
              current: formatNumber(totals.kcal, locale),
              target: formatNumber(target.caloriesKcal, locale),
            })}
      </AppText>

      <ProgressBar
        value={ratio}
        height={9}
        color={isOver ? colors.danger : colors.primary}
        label={t('home.nutrition.title')}
      />

      <AppText variant="small" tone={isOver ? 'danger' : 'muted'}>
        {hideCalories
          ? t('home.nutrition.hiddenHint', {
              target: formatNumber(target.caloriesKcal, locale),
            })
          : isOver
            ? t('home.nutrition.overHint', { over: formatNumber(over, locale) })
            : t('home.nutrition.remainingHint', { remaining: formatNumber(remaining, locale) })}
      </AppText>

      <AppText variant="tiny">
        {t('home.nutrition.proteinLine', {
          current: formatNumber(totals.proteinG, locale, { maximumFractionDigits: 0 }),
          target: formatNumber(target.proteinG, locale, { maximumFractionDigits: 0 }),
        })}
      </AppText>

      <Button
        label={t('home.nutrition.cta')}
        variant="secondary"
        size="sm"
        onPress={onOpen}
        icon={<Icon name="food" size={16} color={colors.primary} strokeWidth={2} />}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  value: {
    fontFamily: fonts.display,
    fontSize: 30,
    lineHeight: 34,
    letterSpacing: -1,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
});
