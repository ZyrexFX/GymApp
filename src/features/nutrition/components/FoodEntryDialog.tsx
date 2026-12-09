import { ArrowLeftRight, Search, UtensilsCrossed } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatNumber } from '@/shared/i18n/format';
import { parseDecimalInput } from '@/shared/lib/number';
import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { TextField } from '@/shared/ui/TextField';
import { focusRing } from '@/shared/ui/styles';
import { useFoodSearch } from '../hooks/useFoodSearch';
import type { DiarySaveInput } from '../hooks/useFoodDiary';
import { entryAsFood, previewEntry, validateEntryQuantity } from '../lib/diary';
import { bilingualAlternateName, bilingualName } from '../lib/food';
import { MEAL_SLOTS, type MealSlot, type SavedFood, type SavedFoodEntry } from '../types';

type FormError = 'food' | 'quantity' | 'generic' | null;

export function FoodEntryDialog({
  visible,
  saving,
  slot,
  initial,
  hideCalories,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  saving: boolean;
  slot: MealSlot;
  initial: SavedFoodEntry | null;
  hideCalories: boolean;
  onClose: () => void;
  onSubmit: (input: DiarySaveInput) => Promise<{ error: Error | null }>;
}) {
  const { t } = useI18n();
  const { height } = useWindowDimensions();
  const { query, setQuery, foods, loading, error } = useFoodSearch();

  const [selectedFood, setSelectedFood] = useState<SavedFood | null>(null);
  const [selectedFoodId, setSelectedFoodId] = useState<string | null>(null);
  const [meal, setMeal] = useState<MealSlot>(slot);
  const [quantity, setQuantity] = useState('');
  const [servingLabelEn, setServingLabelEn] = useState<string | null>(null);
  const [servingLabelId, setServingLabelId] = useState<string | null>(null);
  const [formError, setFormError] = useState<FormError>(null);
  const submitting = useRef(false);

  useEffect(() => {
    if (!visible) return;

    submitting.current = false;
    setSelectedFood(initial ? entryAsFood(initial) : null);
    setSelectedFoodId(initial?.foodId ?? null);
    setMeal(initial?.mealSlot ?? slot);
    setQuantity(initial ? String(initial.quantityG) : '');
    setServingLabelEn(initial?.servingLabelEn ?? null);
    setServingLabelId(initial?.servingLabelId ?? null);
    setFormError(null);
    setQuery('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, initial, slot]);

  function chooseFood(food: SavedFood) {
    setSelectedFood(food);
    setSelectedFoodId(food.id);
    setQuantity(food.servingGrams != null ? String(food.servingGrams) : '100');
    setServingLabelEn(food.servingGrams != null ? food.servingLabelEn : null);
    setServingLabelId(food.servingGrams != null ? food.servingLabelId : null);
    setFormError(null);
  }

  function chooseServing() {
    if (!selectedFood?.servingGrams) return;
    setQuantity(String(selectedFood.servingGrams));
    setServingLabelEn(selectedFood.servingLabelEn);
    setServingLabelId(selectedFood.servingLabelId);
    setFormError(null);
  }

  function changeQuantity(value: string) {
    setQuantity(value);
    setServingLabelEn(null);
    setServingLabelId(null);
    setFormError(null);
  }

  async function submit() {
    if (submitting.current) return;

    if (!selectedFood) {
      setFormError('food');
      return;
    }

    const validation = validateEntryQuantity(quantity);
    if (validation.error) {
      setFormError('quantity');
      return;
    }

    submitting.current = true;
    const result = await onSubmit({
      entryId: initial?.id ?? null,
      foodId: selectedFoodId,
      mealSlot: meal,
      quantityG: validation.quantityG,
      servingLabelEn,
      servingLabelId,
    });

    if (result.error) {
      submitting.current = false;
      setFormError('generic');
      return;
    }
    onClose();
  }

  const parsedQuantity = parseDecimalInput(quantity);
  const preview =
    selectedFood && parsedQuantity != null && parsedQuantity > 0
      ? previewEntry(selectedFood, parsedQuantity)
      : null;
  const maxScrollHeight = Math.max(280, Math.min(540, height - 250));

  return (
    <Dialog
      visible={visible}
      title={
        initial
          ? t('nutrition.diary.dialog.editTitle')
          : t('nutrition.diary.dialog.addTitle', {
              meal: t(`nutrition.diary.meals.${slot}`),
            })
      }
      subtitle={
        initial ? t('nutrition.diary.dialog.editSubtitle') : t('nutrition.diary.dialog.subtitle')
      }
      onClose={onClose}
      dismissible={!saving}
      footer={
        <>
          <Button label={t('common.cancel')} variant="ghost" onPress={onClose} disabled={saving} />
          <Button
            label={saving ? t('common.saving') : t('nutrition.diary.dialog.save')}
            onPress={() => void submit()}
            loading={saving}
            disabled={saving}
          />
        </>
      }
    >
      <ScrollView
        style={{ maxHeight: maxScrollHeight }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {formError === 'generic' ? <InlineNotice tone="danger" body={t('errors.generic')} /> : null}

        {selectedFood ? (
          <SelectedFood
            food={selectedFood}
            foodId={selectedFoodId}
            quantity={quantity}
            preview={preview}
            hideCalories={hideCalories}
            error={formError === 'quantity'}
            onChangeFood={() => {
              setSelectedFood(null);
              setSelectedFoodId(null);
              setFormError(null);
            }}
            onChangeQuantity={changeQuantity}
            onChooseServing={chooseServing}
          />
        ) : (
          <View style={styles.searchBlock}>
            {formError === 'food' ? (
              <InlineNotice tone="danger" body={t('nutrition.diary.dialog.chooseFood')} />
            ) : null}
            <TextField
              label={t('nutrition.diary.dialog.search')}
              value={query}
              onChangeText={setQuery}
              placeholder={t('nutrition.diary.searchPlaceholder')}
              icon={<Search size={18} color={colors.textDim} strokeWidth={2} />}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
            />

            {error ? (
              <InlineNotice tone="danger" body={t('errors.generic')} />
            ) : loading && foods.length === 0 ? (
              <AppText variant="small" tone="muted">
                {t('nutrition.diary.dialog.searching')}
              </AppText>
            ) : foods.length === 0 ? (
              <View style={styles.noFood}>
                <UtensilsCrossed size={24} color={colors.textDim} strokeWidth={2} />
                <AppText variant="small" tone="muted">
                  {t('nutrition.diary.dialog.noResults')}
                </AppText>
              </View>
            ) : (
              <View style={styles.results}>
                {foods.slice(0, 12).map((food) => (
                  <FoodResult key={food.id} food={food} onPress={() => chooseFood(food)} />
                ))}
              </View>
            )}
          </View>
        )}

        <View style={styles.mealBlock}>
          <AppText variant="smallStrong">{t('nutrition.diary.dialog.meal')}</AppText>
          <View
            style={styles.mealOptions}
            accessibilityRole="radiogroup"
            accessibilityLabel={t('nutrition.diary.dialog.meal')}
          >
            {MEAL_SLOTS.map((option) => (
              <MealPill
                key={option}
                slot={option}
                selected={meal === option}
                onPress={() => setMeal(option)}
              />
            ))}
          </View>
        </View>
      </ScrollView>
    </Dialog>
  );
}

function FoodResult({ food, onPress }: { food: SavedFood; onPress: () => void }) {
  const { t, locale } = useI18n();
  const [focused, setFocused] = useState(false);
  const name = bilingualName(food, locale);
  const alternate = bilingualAlternateName(food, locale);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={name}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.result,
        pressed && { backgroundColor: colors.surfaceRaised },
        focused ? focusRing : null,
      ]}
    >
      <View style={styles.resultText}>
        <AppText variant="smallStrong">{name}</AppText>
        {alternate ? (
          <AppText variant="tiny" numberOfLines={1}>
            {alternate}
          </AppText>
        ) : null}
        <AppText variant="tiny">
          {t('nutrition.diary.dialog.resultMacros', {
            kcal: formatNumber(food.kcal, locale, { maximumFractionDigits: 0 }),
            protein: formatNumber(food.proteinG, locale, { maximumFractionDigits: 1 }),
            carbs: formatNumber(food.carbsG, locale, { maximumFractionDigits: 1 }),
            fat: formatNumber(food.fatG, locale, { maximumFractionDigits: 1 }),
          })}
        </AppText>
      </View>
      <Badge label={t(`nutrition.source.${food.source}`)} tone="neutral" />
    </Pressable>
  );
}

function SelectedFood({
  food,
  foodId,
  quantity,
  preview,
  hideCalories,
  error,
  onChangeFood,
  onChangeQuantity,
  onChooseServing,
}: {
  food: SavedFood;
  foodId: string | null;
  quantity: string;
  preview: ReturnType<typeof previewEntry> | null;
  hideCalories: boolean;
  error: boolean;
  onChangeFood: () => void;
  onChangeQuantity: (value: string) => void;
  onChooseServing: () => void;
}) {
  const { t, locale } = useI18n();
  const name = bilingualName(food, locale);
  const alternate = bilingualAlternateName(food, locale);
  const servingLabel =
    locale === 'id'
      ? (food.servingLabelId ?? food.servingLabelEn)
      : (food.servingLabelEn ?? food.servingLabelId);

  return (
    <View style={styles.selected}>
      <View style={styles.selectedHead}>
        <View style={styles.selectedText}>
          <AppText variant="smallStrong">{name}</AppText>
          {alternate ? (
            <AppText variant="tiny" numberOfLines={1}>
              {alternate}
            </AppText>
          ) : null}
          {!foodId ? (
            <AppText variant="tiny" style={styles.deletedFood}>
              {t('nutrition.diary.dialog.deletedFood')}
            </AppText>
          ) : null}
        </View>
        <Button
          label={t('nutrition.diary.dialog.change')}
          variant="ghost"
          size="sm"
          icon={<ArrowLeftRight size={14} color={colors.textMuted} strokeWidth={2} />}
          onPress={onChangeFood}
        />
      </View>

      <View style={styles.portionRow}>
        <View style={styles.portionField}>
          <TextField
            label={t('nutrition.diary.dialog.quantity')}
            value={quantity}
            onChangeText={onChangeQuantity}
            placeholder="100"
            keyboardType="decimal-pad"
            inputMode="decimal"
            error={error ? t('nutrition.diary.dialog.invalidQuantity') : undefined}
            hint={error ? undefined : t('nutrition.diary.dialog.quantityHint')}
            required
          />
        </View>
        {food.servingGrams != null ? (
          <View style={styles.portionField}>
            <AppText variant="smallStrong">{t('nutrition.diary.dialog.quickPick')}</AppText>
            <Button
              label={t('nutrition.diary.dialog.servingPick', {
                label: servingLabel ?? t('nutrition.diary.dialog.servingFallback'),
                grams: formatNumber(food.servingGrams, locale, {
                  maximumFractionDigits: 1,
                }),
              })}
              variant="secondary"
              size="sm"
              onPress={onChooseServing}
              fullWidth
            />
          </View>
        ) : null}
      </View>

      {preview ? (
        <View style={styles.preview}>
          {!hideCalories ? (
            <AppText variant="smallStrong" tone="primary">
              {t('nutrition.diary.dialog.previewKcal', {
                value: formatNumber(preview.kcal, locale, { maximumFractionDigits: 0 }),
              })}
            </AppText>
          ) : null}
          <AppText variant="tiny">
            {t('nutrition.diary.dialog.previewMacros', {
              protein: formatNumber(preview.proteinG, locale, { maximumFractionDigits: 1 }),
              carbs: formatNumber(preview.carbsG, locale, { maximumFractionDigits: 1 }),
              fat: formatNumber(preview.fatG, locale, { maximumFractionDigits: 1 }),
            })}
          </AppText>
        </View>
      ) : null}
    </View>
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
      <AppText variant="smallStrong" style={selected ? styles.mealPillTextSelected : undefined}>
        {t(`nutrition.diary.meals.${slot}`)}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    gap: spacing.md,
    paddingBottom: spacing.xs,
  },
  searchBlock: {
    gap: spacing.sm,
  },
  results: {
    gap: 2,
  },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
  },
  resultText: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  noFood: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.lg,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
  },
  selected: {
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
  },
  selectedHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  selectedText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  deletedFood: {
    color: colors.warning,
  },
  portionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  portionField: {
    flexGrow: 1,
    flexBasis: 180,
    gap: 6,
    minWidth: 0,
  },
  preview: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    gap: 8,
  },
  mealBlock: {
    gap: 6,
  },
  mealOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  mealPill: {
    minHeight: 40,
    paddingHorizontal: spacing.md,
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
  mealPillTextSelected: {
    color: colors.onPrimary,
  },
});
