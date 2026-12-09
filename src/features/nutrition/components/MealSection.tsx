import { Coffee, Cookie, Moon, Plus, Sun } from 'lucide-react-native';
import type { ComponentType } from 'react';
import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatNumber } from '@/shared/i18n/format';
import { colors } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import type { MealSlot, SavedFoodEntry } from '../types';
import { FoodEntryRow } from './FoodEntryRow';

const MEAL_ICONS: Record<
  MealSlot,
  ComponentType<{ size?: number; color?: string; strokeWidth?: number }>
> = {
  breakfast: Coffee,
  lunch: Sun,
  dinner: Moon,
  snack: Cookie,
};

export function MealSection({
  slot,
  entries,
  hideCalories,
  deletingId,
  onAdd,
  onEdit,
  onDelete,
}: {
  slot: MealSlot;
  entries: SavedFoodEntry[];
  hideCalories: boolean;
  deletingId: string | null;
  onAdd: () => void;
  onEdit: (entry: SavedFoodEntry) => void;
  onDelete: (entry: SavedFoodEntry) => void;
}) {
  const { t, locale } = useI18n();
  const Icon = MEAL_ICONS[slot];
  const kcal = entries.reduce((sum, entry) => sum + entry.kcal, 0);
  const entryCount = t(
    entries.length === 1 ? 'nutrition.diary.entryCountOne' : 'nutrition.diary.entryCount',
    { count: entries.length },
  );

  return (
    <Card padding="md" style={styles.card}>
      <View style={styles.head}>
        <View style={styles.titleRow}>
          <View style={styles.iconBox}>
            <Icon size={18} color={colors.primary} strokeWidth={2} />
          </View>
          <View style={styles.titleText}>
            <AppText variant="h3">{t(`nutrition.diary.meals.${slot}`)}</AppText>
            <AppText variant="tiny">
              {entries.length === 0
                ? t('nutrition.diary.mealEmpty')
                : hideCalories
                  ? entryCount
                  : `${entryCount} · ${t('nutrition.diary.mealKcal', {
                      value: formatNumber(Math.round(kcal), locale),
                    })}`}
            </AppText>
          </View>
        </View>
        <Button
          label={t('nutrition.diary.addToMeal')}
          variant="secondary"
          size="sm"
          icon={<Plus size={15} color={colors.text} strokeWidth={2.4} />}
          onPress={onAdd}
        />
      </View>

      {entries.map((entry) => (
        <FoodEntryRow
          key={entry.id}
          entry={entry}
          hideCalories={hideCalories}
          deleting={deletingId === entry.id}
          onEdit={() => onEdit(entry)}
          onDelete={() => onDelete(entry)}
        />
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 2,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
    paddingBottom: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSunken,
  },
  titleText: {
    gap: 1,
    flexShrink: 1,
  },
});
