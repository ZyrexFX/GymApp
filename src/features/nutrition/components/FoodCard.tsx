import { Icon, type IconName } from '@/shared/ui/Icon';
import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatNumber } from '@/shared/i18n/format';
import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { foodAlternateName, foodName, servingKcal } from '../lib/food';
import type { FoodSource, SavedFood } from '../types';

const SOURCE_ICONS: Record<FoodSource, IconName> = {
  usda: 'database',
  recipe: 'food',
  openfoodfacts: 'book-open',
  fatsecret: 'search',
  custom: 'profile',
};

const SOURCE_TONES: Record<FoodSource, 'neutral' | 'primary' | 'accent'> = {
  usda: 'neutral',
  recipe: 'primary',
  openfoodfacts: 'primary',
  fatsecret: 'neutral',
  custom: 'accent',
};

function formatMacro(value: number, locale: 'en' | 'id'): string {
  return formatNumber(value, locale, {
    maximumFractionDigits: 1,
    minimumFractionDigits: 0,
  });
}

export function FoodCard({ food, onDelete }: { food: SavedFood; onDelete?: () => void }) {
  const { t, locale } = useI18n();
  const sourceIcon = SOURCE_ICONS[food.source];
  const alternate = foodAlternateName(food, locale);
  const servingEnergy = servingKcal(food);

  const servingText =
    food.servingGrams === null
      ? null
      : food.servingLabelEn || food.servingLabelId
        ? t('nutrition.serving', {
            label:
              (locale === 'id' ? food.servingLabelId : food.servingLabelEn) ??
              food.servingLabelEn ??
              food.servingLabelId ??
              '',
            grams: formatMacro(food.servingGrams, locale),
          })
        : t('nutrition.servingGramsValue', {
            grams: formatMacro(food.servingGrams, locale),
          });

  return (
    <Card style={styles.card} testID={`food-card-${food.id}`}>
      <View style={styles.head}>
        <View style={styles.iconBox}>
          <Icon name={sourceIcon} size={20} color={colors.primary} strokeWidth={2} />
        </View>
        <View style={styles.headText}>
          <AppText variant="h3">{foodName(food, locale)}</AppText>
          {alternate ? <AppText variant="tiny">{alternate}</AppText> : null}
        </View>
        <Badge label={t(`nutrition.source.${food.source}`)} tone={SOURCE_TONES[food.source]} />
      </View>

      <View style={styles.stats}>
        <View style={styles.stat}>
          <AppText variant="tiny" style={styles.statLabel}>
            {t('nutrition.per100g')}
          </AppText>
          <AppText variant="bodyStrong" style={styles.kcal}>
            {t('nutrition.kcalValue', { value: formatMacro(food.kcal, locale) })}
          </AppText>
        </View>
        <Stat
          label={t('nutrition.macros.protein')}
          value={t('nutrition.macroValue', { value: formatMacro(food.proteinG, locale) })}
        />
        <Stat
          label={t('nutrition.macros.carbs')}
          value={t('nutrition.macroValue', { value: formatMacro(food.carbsG, locale) })}
        />
        <Stat
          label={t('nutrition.macros.fat')}
          value={t('nutrition.macroValue', { value: formatMacro(food.fatG, locale) })}
        />
        <Stat
          label={t('nutrition.macros.fiber')}
          value={t('nutrition.macroValue', { value: formatMacro(food.fiberG, locale) })}
        />
      </View>

      {servingText ? (
        <View style={styles.servingRow}>
          <Icon name="weight" size={14} color={colors.textDim} strokeWidth={2} />
          <AppText variant="tiny">
            {servingText}
            {servingEnergy !== null
              ? ` · ${t('nutrition.servingKcal', {
                  value: formatMacro(servingEnergy, locale),
                })}`
              : ''}
          </AppText>
        </View>
      ) : null}

      {food.isCustom && onDelete ? (
        <View style={styles.actions}>
          <Button
            label={t('nutrition.deleteFood')}
            variant="ghost"
            size="sm"
            icon={<Icon name="trash" size={15} color={colors.textMuted} strokeWidth={2} />}
            onPress={onDelete}
          />
        </View>
      ) : null}
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <AppText variant="tiny" style={styles.statLabel}>
        {label}
      </AppText>
      <AppText variant="smallStrong">{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceSunken,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headText: {
    flexShrink: 1,
    gap: 2,
    minWidth: 0,
  },
  stats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  stat: {
    gap: 2,
    minWidth: 58,
  },
  statLabel: {
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    fontSize: 11,
  },
  kcal: {
    color: colors.primarySoft,
  },
  servingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
