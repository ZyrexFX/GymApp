import { StyleSheet, View } from 'react-native';

import { macroRatio } from '@/features/nutrition/lib/diary';
import type { DayTotals, SavedNutritionTarget } from '@/features/nutrition/types';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatNumber } from '@/shared/i18n/format';
import { useAnimatedNumber } from '@/shared/motion/useAnimatedNumber';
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
  const ratio = target ? macroRatio(totals.kcal, target.caloriesKcal) : 0;
  const percent = Math.round(ratio * 100);
  const remaining = target ? Math.max(0, target.caloriesKcal - totals.kcal) : 0;
  const over = target ? Math.max(0, totals.kcal - target.caloriesKcal) : 0;
  const isOver = target ? totals.kcal > target.caloriesKcal : false;
  const shownKcal = useAnimatedNumber(totals.kcal, { decimals: 2 });
  const shownTarget = useAnimatedNumber(target?.caloriesKcal ?? 0, { decimals: 2 });
  const shownPercent = useAnimatedNumber(percent);
  const shownRemaining = useAnimatedNumber(remaining, { decimals: 2 });
  const shownOver = useAnimatedNumber(over, { decimals: 2 });
  const shownProtein = useAnimatedNumber(totals.proteinG);
  const shownProteinTarget = useAnimatedNumber(target?.proteinG ?? 0);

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

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <AppText variant="h3">{t('home.nutrition.title')}</AppText>
        <AppText testID="nutrition-percent" variant="tiny" tone={isOver ? 'danger' : 'dim'}>
          {isOver
            ? t('home.nutrition.overLabel', { percent: shownPercent })
            : t('home.nutrition.percentLabel', { percent: shownPercent })}
        </AppText>
      </View>

      <AppText testID="nutrition-value" style={styles.value}>
        {hideCalories
          ? t('home.nutrition.hidden')
          : t('home.nutrition.value', {
              current: formatNumber(shownKcal, locale),
              target: formatNumber(shownTarget, locale),
            })}
      </AppText>

      <ProgressBar
        value={ratio}
        height={9}
        color={isOver ? colors.danger : colors.primary}
        label={t('home.nutrition.title')}
        testID="nutrition-bar"
      />

      <AppText testID="nutrition-hint" variant="small" tone={isOver ? 'danger' : 'muted'}>
        {hideCalories
          ? t('home.nutrition.hiddenHint', {
              target: formatNumber(shownTarget, locale),
            })
          : isOver
            ? t('home.nutrition.overHint', { over: formatNumber(shownOver, locale) })
            : t('home.nutrition.remainingHint', {
                remaining: formatNumber(shownRemaining, locale),
              })}
      </AppText>

      <AppText testID="nutrition-protein" variant="tiny">
        {t('home.nutrition.proteinLine', {
          current: formatNumber(shownProtein, locale, { maximumFractionDigits: 0 }),
          target: formatNumber(shownProteinTarget, locale, { maximumFractionDigits: 0 }),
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
