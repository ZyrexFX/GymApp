import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatNumber } from '@/shared/i18n/format';
import { colors, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Card } from '@/shared/ui/Card';
import { ProgressBar } from '@/shared/ui/ProgressBar';
import { macroRatio } from '../lib/diary';
import { MEAL_SLOTS, type SavedFoodEntry } from '../types';

/** Ringkasan kalori per waktu makan terhadap target harian (khusus desktop). */
export function MealBreakdownCard({
  entries,
  targetCalories,
  hideCalories,
}: {
  entries: SavedFoodEntry[];
  targetCalories: number;
  hideCalories: boolean;
}) {
  const { t, locale } = useI18n();

  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <AppText variant="h3">{t('nutrition.diary.breakdown.title')}</AppText>
        <AppText variant="tiny">{t('nutrition.diary.breakdown.subtitle')}</AppText>
      </View>

      <View style={styles.rows}>
        {MEAL_SLOTS.map((slot) => {
          const kcal = entries
            .filter((entry) => entry.mealSlot === slot)
            .reduce((sum, entry) => sum + entry.kcal, 0);
          const hasEntries = entries.some((entry) => entry.mealSlot === slot);

          return (
            <View key={slot} style={styles.row}>
              <AppText variant="small" style={styles.mealName} numberOfLines={1}>
                {t(`nutrition.diary.meals.${slot}`)}
              </AppText>
              <View style={styles.bar}>
                <ProgressBar
                  value={macroRatio(kcal, targetCalories)}
                  height={6}
                  trackColor={colors.surfaceRaised}
                  color={colors.primary}
                  label={t(`nutrition.diary.meals.${slot}`)}
                />
              </View>
              <AppText variant="small" style={styles.value} numberOfLines={1}>
                {hideCalories || !hasEntries
                  ? '—'
                  : t('nutrition.diary.mealKcal', {
                      value: formatNumber(Math.round(kcal), locale, {
                        maximumFractionDigits: 0,
                      }),
                    })}
              </AppText>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
  },
  head: {
    gap: 2,
  },
  rows: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  mealName: {
    width: 104,
    color: colors.text,
  },
  bar: {
    flex: 1,
    minWidth: 0,
  },
  value: {
    width: 72,
    textAlign: 'right',
    color: colors.textMuted,
  },
});
