import { useState } from 'react';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { Pressable, StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatNumber } from '@/shared/i18n/format';
import { parseDecimalInput } from '@/shared/lib/number';
import { colors, fonts, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { TextField } from '@/shared/ui/TextField';
import { useResponsive } from '@/shared/ui/Screen';
import { focusRing } from '@/shared/ui/styles';
import { previewEntry, validateEntryQuantity } from '../lib/diary';
import { bilingualAlternateName, bilingualName } from '../lib/food';
import { MEAL_SLOTS, type MealSlot, type SavedFood } from '../types';

const MEAL_ICONS: Record<MealSlot, IconName> = {
  breakfast: 'breakfast',
  lunch: 'lunch',
  dinner: 'dinner',
  snack: 'snacks',
};

export type MealLogError = 'food' | 'quantity' | 'generic' | null;

/**
 * Formulir catat makan inline: pilih makanan, atur porsi, lihat estimasi,
 * lalu simpan. Estimasi hanya pratinjau; server tetap menghitung ulang.
 */
export function MealLogForm({
  food,
  foodMissing,
  editing,
  mealSlot,
  quantity,
  servingLabelEn,
  servingLabelId,
  saving,
  hideCalories,
  error,
  notice,
  metaLabel,
  onOpenPicker,
  onChangeMeal,
  onChangeQuantity,
  onChooseServing,
  onSubmit,
  onCancelEdit,
}: {
  food: SavedFood | null;
  foodMissing: boolean;
  editing: boolean;
  mealSlot: MealSlot;
  quantity: string;
  servingLabelEn: string | null;
  servingLabelId: string | null;
  saving: boolean;
  hideCalories: boolean;
  error: MealLogError;
  notice: string | null;
  metaLabel: string;
  onOpenPicker: () => void;
  onChangeMeal: (slot: MealSlot) => void;
  onChangeQuantity: (value: string) => void;
  onChooseServing: () => void;
  onSubmit: () => void;
  onCancelEdit: () => void;
}) {
  const { t, locale } = useI18n();
  const { isDesktop } = useResponsive();

  const parsedQuantity = parseDecimalInput(quantity);
  const quantityError = error === 'quantity' ? t('nutrition.diary.log.invalidQuantity') : undefined;
  const preview =
    food && parsedQuantity != null && parsedQuantity > 0
      ? previewEntry(food, parsedQuantity)
      : null;
  const servingLabel =
    locale === 'id' ? (servingLabelId ?? servingLabelEn) : (servingLabelEn ?? servingLabelId);
  const foodName = food ? bilingualName(food, locale) : null;
  const foodAlternate = food ? bilingualAlternateName(food, locale) : null;
  const validation = validateEntryQuantity(quantity);
  const canSubmit = Boolean(food) && !validation.error && !saving;

  return (
    <Card style={styles.card}>
      {isDesktop ? (
        <AppText variant="h3">
          {editing ? t('nutrition.diary.log.editTitle') : t('nutrition.diary.log.title')}
        </AppText>
      ) : null}

      <View style={styles.mealHead}>
        <View style={styles.mealIcon}>
          <Icon name={MEAL_ICONS[mealSlot]} size={20} color={colors.gold} strokeWidth={2} />
        </View>
        <View style={styles.mealTitleWrap}>
          <AppText variant="h3">{t(`nutrition.diary.meals.${mealSlot}`)}</AppText>
          <AppText variant="tiny">{metaLabel}</AppText>
        </View>
      </View>

      <View
        style={styles.mealOptions}
        accessibilityRole="radiogroup"
        accessibilityLabel={t('nutrition.diary.log.meal')}
      >
        {MEAL_SLOTS.map((option) => (
          <MealPill
            key={option}
            slot={option}
            selected={mealSlot === option}
            onPress={() => onChangeMeal(option)}
          />
        ))}
      </View>

      <View style={styles.field}>
        <View style={styles.fieldLabelRow}>
          <AppText variant="smallStrong">{t('nutrition.diary.log.menu')}</AppText>
          {food ? (
            <AppText variant="tiny" tone="primary">
              {t('nutrition.diary.log.changeFood')}
            </AppText>
          ) : null}
        </View>
        <Pressable
          onPress={onOpenPicker}
          accessibilityRole="button"
          accessibilityLabel={
            foodName
              ? `${t('nutrition.diary.log.changeFood')}: ${foodName}`
              : t('nutrition.diary.log.menuPlaceholder')
          }
          style={({ pressed }) => [
            styles.foodField,
            pressed && { backgroundColor: colors.surfaceRaised },
            error === 'food' ? styles.foodFieldError : null,
          ]}
        >
          <Icon
            name={food ? 'food' : 'search'}
            size={18}
            color={food ? colors.primary : colors.textDim}
            strokeWidth={2}
          />
          <View style={styles.foodText}>
            <AppText variant="bodyStrong" numberOfLines={1} tone={food ? 'default' : 'dim'}>
              {foodName ?? t('nutrition.diary.log.menuPlaceholder')}
            </AppText>
            {foodAlternate ? (
              <AppText variant="tiny" numberOfLines={1}>
                {foodAlternate}
              </AppText>
            ) : null}
          </View>
          <Icon
            name={food ? 'arrow-left-right' : 'chevron-down'}
            size={16}
            color={colors.textMuted}
            strokeWidth={2}
          />
        </Pressable>
        {error === 'food' ? (
          <AppText variant="tiny" style={styles.errorText}>
            {t('nutrition.diary.log.chooseFood')}
          </AppText>
        ) : null}
        {foodMissing ? (
          <AppText variant="tiny" style={styles.warningText}>
            {t('nutrition.diary.log.deletedFood')}
          </AppText>
        ) : null}
      </View>

      <View style={styles.portionRow}>
        <TextField
          label={t('nutrition.diary.log.portion')}
          value={quantity}
          onChangeText={onChangeQuantity}
          placeholder="100"
          keyboardType="decimal-pad"
          inputMode="decimal"
          error={quantityError}
          hint={quantityError ? undefined : t('nutrition.diary.log.quantityHint')}
          required
          containerStyle={styles.portionField}
        />
        {food?.servingGrams != null ? (
          <View style={styles.servingField} testID="serving-quick-pick">
            <AppText variant="smallStrong">{t('nutrition.diary.log.quickPick')}</AppText>
            <Button
              testID="serving-quick-pick-button"
              label={t('nutrition.diary.log.servingPick', {
                label: servingLabel ?? t('nutrition.diary.log.servingFallback'),
                grams: formatNumber(food.servingGrams, locale, {
                  maximumFractionDigits: 1,
                }),
              })}
              variant="secondary"
              onPress={onChooseServing}
              fullWidth
              style={styles.servingButton}
            />
          </View>
        ) : null}
      </View>

      <Card tone="sunken" padding="md" style={styles.estimate}>
        <AppText variant="tiny" style={styles.estimateLabel} uppercase>
          {t('nutrition.diary.log.estimateLabel')}
        </AppText>
        {preview ? (
          <View style={styles.estimateRow}>
            {!hideCalories ? (
              <AppText variant="smallStrong" tone="primary">
                {t('nutrition.diary.log.estimateKcal', {
                  value: formatNumber(preview.kcal, locale, { maximumFractionDigits: 0 }),
                })}
              </AppText>
            ) : null}
            <AppText variant="small">
              {t('nutrition.diary.log.estimateMacros', {
                protein: formatNumber(preview.proteinG, locale, { maximumFractionDigits: 1 }),
                carbs: formatNumber(preview.carbsG, locale, { maximumFractionDigits: 1 }),
                fat: formatNumber(preview.fatG, locale, { maximumFractionDigits: 1 }),
              })}
            </AppText>
          </View>
        ) : (
          <AppText variant="small">{t('nutrition.diary.log.estimateEmpty')}</AppText>
        )}
      </Card>

      {error === 'generic' ? <InlineNotice tone="danger" body={t('errors.generic')} /> : null}
      {notice ? <InlineNotice tone="success" body={notice} /> : null}

      <Button
        label={
          saving
            ? t('nutrition.diary.log.saving')
            : editing
              ? t('nutrition.diary.log.saveChanges')
              : t('nutrition.diary.log.save')
        }
        onPress={onSubmit}
        loading={saving}
        disabled={!canSubmit}
        icon={
          saving ? undefined : (
            <Icon name="check" size={17} color={colors.onPrimary} strokeWidth={2.6} />
          )
        }
        fullWidth
      />
      {editing ? (
        <Button label={t('nutrition.diary.log.cancel')} variant="ghost" onPress={onCancelEdit} />
      ) : null}

      <AppText variant="tiny">{t('nutrition.diary.log.hint')}</AppText>
    </Card>
  );
}

function MealPill({
  slot,
  selected,
  onPress,
}: {
  slot: MealSlot;
  selected: boolean;
  onPress: () => void;
}) {
  const { t } = useI18n();
  const [focused, setFocused] = useState(false);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={t(`nutrition.diary.meals.${slot}`)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.mealPill,
        selected && styles.mealPillSelected,
        pressed && !selected && styles.mealPillPressed,
        focused ? focusRing : null,
      ]}
    >
      <AppText variant="tiny" style={selected ? styles.mealPillTextSelected : styles.mealPillText}>
        {t(`nutrition.diary.meals.${slot}`)}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
  },
  mealHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  mealIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.goldSurface,
  },
  mealTitleWrap: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  mealOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  mealPill: {
    minHeight: 32,
    paddingHorizontal: 10,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mealPillSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  mealPillPressed: {
    backgroundColor: colors.surfaceRaised,
  },
  mealPillText: {
    color: colors.textMuted,
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
  },
  mealPillTextSelected: {
    color: colors.onPrimary,
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
  },
  field: {
    gap: 7,
  },
  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  foodField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 60,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
  },
  foodFieldError: {
    borderColor: colors.danger,
  },
  foodText: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  portionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  portionField: {
    flexGrow: 1,
    flexBasis: 140,
    minWidth: 0,
  },
  servingField: {
    flexGrow: 1,
    flexBasis: 180,
    gap: 7,
    minWidth: 0,
  },
  servingButton: {
    minHeight: 52,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  estimate: {
    gap: 4,
  },
  estimateLabel: {
    color: colors.textMuted,
    letterSpacing: 1.1,
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
  },
  estimateRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    gap: 8,
  },
  errorText: {
    color: colors.dangerSoft,
  },
  warningText: {
    color: colors.warning,
  },
});
