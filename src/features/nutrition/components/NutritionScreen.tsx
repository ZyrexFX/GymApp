import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type ScrollViewInstance } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import {
  formatDate,
  formatTime,
  toLocalDateString,
} from '@/shared/i18n/format';
import { colors, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Dialog } from '@/shared/ui/Dialog';
import { Icon } from '@/shared/ui/Icon';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { PageHeader } from '@/shared/ui/PageHeader';
import { Screen, useResponsive } from '@/shared/ui/Screen';
import { DateNavigator } from './DateNavigator';
import { FoodEntryRow } from './FoodEntryRow';
import { FoodPickerDialog } from './FoodPickerDialog';
import { MealBreakdownCard } from './MealBreakdownCard';
import { MealLogForm, type MealLogError } from './MealLogForm';
import { NutritionProgressCard } from './NutritionProgressCard';
import { useFoodDiary } from '../hooks/useFoodDiary';
import { useNutritionTarget } from '../hooks/useNutritionTarget';
import {
  dateFromLocalDate,
  entryAsFood,
  sumDayTotals,
  validateEntryQuantity,
} from '../lib/diary';
import { bilingualName } from '../lib/food';
import type { MealSlot, SavedFood, SavedFoodEntry } from '../types';

function defaultMealSlot(date = new Date()): MealSlot {
  const hour = date.getHours();
  if (hour < 11) return 'breakfast';
  if (hour < 15) return 'lunch';
  if (hour < 21) return 'dinner';
  return 'snack';
}

export function NutritionScreen() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { isDesktop } = useResponsive();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const {
    target,
    hideCalories,
    loading: targetLoading,
    savingPreference,
    error: targetError,
    refresh: refreshTarget,
    toggleHideCalories,
    timezone,
  } = useNutritionTarget();

  const today = toLocalDateString(new Date(), timezone);
  const [localDate, setLocalDate] = useState(() => today);
  const previousToday = useRef(today);

  useEffect(() => {
    if (localDate === previousToday.current) setLocalDate(today);
    previousToday.current = today;
  }, [localDate, today]);

  const { entries, loading, saving, deletingId, error, refresh, save, remove } =
    useFoodDiary(localDate);

  const [mealSlot, setMealSlot] = useState<MealSlot>(() => defaultMealSlot());
  const [food, setFood] = useState<SavedFood | null>(null);
  const [foodId, setFoodId] = useState<string | null>(null);
  const [editing, setEditing] = useState<SavedFoodEntry | null>(null);
  const [quantity, setQuantity] = useState('');
  const [servingLabelEn, setServingLabelEn] = useState<string | null>(null);
  const [servingLabelId, setServingLabelId] = useState<string | null>(null);
  const [formError, setFormError] = useState<MealLogError>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<SavedFoodEntry | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const clearForm = useCallback(() => {
    setFood(null);
    setFoodId(null);
    setEditing(null);
    setQuantity('');
    setServingLabelEn(null);
    setServingLabelId(null);
    setFormError(null);
  }, []);

  useEffect(() => {
    clearForm();
    setMealSlot(defaultMealSlot());
    setNotice(null);
  }, [localDate, clearForm]);

  const totals = sumDayTotals(entries);

  function selectFood(next: SavedFood) {
    setFood(next);
    setFoodId(next.id);
    setQuantity(next.servingGrams != null ? String(next.servingGrams) : '100');
    setServingLabelEn(next.servingGrams != null ? next.servingLabelEn : null);
    setServingLabelId(next.servingGrams != null ? next.servingLabelId : null);
    setFormError(null);
    setNotice(null);
  }

  function changeQuantity(value: string) {
    setQuantity(value);
    setServingLabelEn(null);
    setServingLabelId(null);
    setFormError(null);
  }

  function chooseServing() {
    if (!food?.servingGrams) return;
    setQuantity(String(food.servingGrams));
    setServingLabelEn(food.servingLabelEn);
    setServingLabelId(food.servingLabelId);
    setFormError(null);
  }

  function startEdit(entry: SavedFoodEntry) {
    setEditing(entry);
    setFood(entryAsFood(entry));
    setFoodId(entry.foodId);
    setMealSlot(entry.mealSlot);
    setQuantity(String(entry.quantityG));
    setServingLabelEn(entry.servingLabelEn);
    setServingLabelId(entry.servingLabelId);
    setFormError(null);
    setNotice(null);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }

  function cancelEdit() {
    clearForm();
    setNotice(null);
  }

  async function submitMeal() {
    if (!food) {
      setFormError('food');
      return;
    }

    const validation = validateEntryQuantity(quantity);
    if (validation.error) {
      setFormError('quantity');
      return;
    }

    const wasEditing = Boolean(editing);
    setFormError(null);
    const result = await save({
      entryId: editing?.id ?? null,
      foodId,
      mealSlot,
      quantityG: validation.quantityG,
      servingLabelEn,
      servingLabelId,
    });

    if (result.error) {
      setFormError('generic');
      return;
    }

    clearForm();
    setNotice(
      t(wasEditing ? 'nutrition.diary.log.savedChanges' : 'nutrition.diary.log.saved'),
    );
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleteError(null);
    const result = await remove(deleteTarget);
    if (result.error) {
      setDeleteError(t('nutrition.diary.delete.error'));
      return;
    }
    if (editing?.id === deleteTarget.id) clearForm();
    setNotice(null);
    setDeleteTarget(null);
  }

  const isToday = localDate === today;
  const metaLabel = `${
    isToday
      ? t('nutrition.diary.today')
      : formatDate(dateFromLocalDate(localDate), locale, { day: 'numeric', month: 'short' })
  } · ${formatTime(editing?.recordedAt ?? new Date(), locale)}`;

  const dateControl = (
    <DateNavigator localDate={localDate} today={today} onChange={setLocalDate} />
  );

  const targetBlock = targetLoading ? (
    <AppText variant="small" tone="muted">
      {t('common.loading')}
    </AppText>
  ) : targetError ? (
    <InlineNotice
      tone="danger"
      body={t('nutrition.diary.errors.target')}
      actionLabel={t('common.retry')}
      onAction={() => void refreshTarget()}
    />
  ) : target ? (
    <NutritionProgressCard
      target={target}
      totals={totals}
      hideCalories={hideCalories}
      savingPreference={savingPreference}
      onToggleHideCalories={() => void toggleHideCalories()}
      dateControl={dateControl}
    />
  ) : (
    <View style={styles.fallback}>
      {dateControl}
      <InlineNotice
        tone="warning"
        title={t('nutrition.diary.missing.title')}
        body={t('nutrition.diary.missing.body')}
        actionLabel={t('nutrition.diary.missing.action')}
        onAction={() => router.navigate('/profile')}
      />
    </View>
  );

  const logForm = (
    <MealLogForm
      food={food}
      foodMissing={Boolean(editing) && !foodId}
      editing={Boolean(editing)}
      mealSlot={mealSlot}
      quantity={quantity}
      servingLabelEn={servingLabelEn}
      servingLabelId={servingLabelId}
      saving={saving}
      hideCalories={hideCalories}
      error={formError}
      notice={notice}
      metaLabel={metaLabel}
      onOpenPicker={() => setPickerOpen(true)}
      onChangeMeal={setMealSlot}
      onChangeQuantity={changeQuantity}
      onChooseServing={chooseServing}
      onSubmit={() => void submitMeal()}
      onCancelEdit={cancelEdit}
    />
  );

  const loggedCard = (
    <Card style={styles.loggedCard}>
      <View style={styles.sectionHead}>
        <AppText variant="h3">{t('nutrition.diary.logged.title')}</AppText>
        {entries.length > 0 ? (
          <AppText variant="tiny">
            {t('nutrition.diary.logged.count', { count: entries.length })}
          </AppText>
        ) : null}
      </View>

      {error ? (
        <InlineNotice
          tone="danger"
          body={t('nutrition.diary.errors.entries')}
          actionLabel={t('common.retry')}
          onAction={() => void refresh()}
        />
      ) : loading && entries.length === 0 ? (
        <AppText variant="small" tone="muted">
          {t('common.loading')}
        </AppText>
      ) : entries.length === 0 ? (
        <AppText variant="small">{t('nutrition.diary.logged.empty')}</AppText>
      ) : (
        <View>
          {entries.map((entry, index) => (
            <FoodEntryRow
              key={entry.id}
              entry={entry}
              hideCalories={hideCalories}
              deleting={deletingId === entry.id}
              divider={index > 0}
              onEdit={() => startEdit(entry)}
              onDelete={() => {
                setDeleteError(null);
                setDeleteTarget(entry);
              }}
            />
          ))}
        </View>
      )}
    </Card>
  );

  return (
    <>
      <Screen scrollRef={scrollRef}>
        <PageHeader
          eyebrow={t('nutrition.diary.eyebrow')}
          title={
            isDesktop ? t('nutrition.diary.titleDesktop') : t('nutrition.diary.title')
          }
          subtitle={
            isDesktop ? t('nutrition.diary.descriptionDesktop') : t('nutrition.diary.description')
          }
          action={
            <Button
              label={t('nutrition.diary.openFoods')}
              variant="secondary"
              size="sm"
              icon={<Icon name="book-open" size={15} color={colors.text} strokeWidth={2} />}
              onPress={() => router.navigate('/nutrition/foods')}
            />
          }
        />

        {isDesktop ? (
          <View style={styles.columns}>
            <View style={styles.mainCol}>
              {targetBlock}
              {target ? (
                <MealBreakdownCard
                  entries={entries}
                  targetCalories={target.caloriesKcal}
                  hideCalories={hideCalories}
                />
              ) : null}
            </View>
            <View style={styles.sideCol}>
              {logForm}
              {loggedCard}
            </View>
          </View>
        ) : (
          <>
            {targetBlock}
            {logForm}
            {loggedCard}
          </>
        )}
      </Screen>

      <FoodPickerDialog
        visible={pickerOpen}
        selectedId={foodId}
        onSelect={selectFood}
        onClose={() => setPickerOpen(false)}
      />

      <Dialog
        visible={Boolean(deleteTarget)}
        title={t('nutrition.diary.delete.title')}
        subtitle={
          deleteTarget
            ? t('nutrition.diary.delete.body', {
                name: bilingualName(deleteTarget, locale),
              })
            : undefined
        }
        onClose={() => setDeleteTarget(null)}
        dismissible={!deletingId}
        footer={
          <>
            <Button
              label={t('common.cancel')}
              variant="ghost"
              onPress={() => setDeleteTarget(null)}
              disabled={Boolean(deletingId)}
            />
            <Button
              label={
                deletingId
                  ? t('nutrition.diary.delete.deleting')
                  : t('nutrition.diary.delete.confirm')
              }
              variant="danger"
              onPress={() => void confirmDelete()}
              loading={Boolean(deletingId)}
              disabled={Boolean(deletingId)}
            />
          </>
        }
      >
        {deleteError ? <InlineNotice tone="danger" body={deleteError} /> : null}
      </Dialog>
    </>
  );
}

const styles = StyleSheet.create({
  columns: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.lg,
  },
  mainCol: {
    flex: 1.6,
    minWidth: 0,
    gap: spacing.lg,
  },
  sideCol: {
    flex: 1,
    minWidth: 0,
    gap: spacing.lg,
  },
  fallback: {
    gap: spacing.md,
  },
  loggedCard: {
    gap: spacing.xs,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
});
