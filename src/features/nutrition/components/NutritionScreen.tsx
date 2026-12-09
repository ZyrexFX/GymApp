import { useRouter } from 'expo-router';
import { BookOpen, UtensilsCrossed } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { toLocalDateString } from '@/shared/i18n/format';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { EmptyState } from '@/shared/ui/EmptyState';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { PageHeader } from '@/shared/ui/PageHeader';
import { Screen } from '@/shared/ui/Screen';
import { DateNavigator } from './DateNavigator';
import { FoodEntryDialog } from './FoodEntryDialog';
import { MealSection } from './MealSection';
import { TargetCard } from './TargetCard';
import { useFoodDiary } from '../hooks/useFoodDiary';
import { useNutritionTarget } from '../hooks/useNutritionTarget';
import { dayCompletion, sumDayTotals } from '../lib/diary';
import { bilingualName } from '../lib/food';
import { MEAL_SLOTS, type MealSlot, type SavedFoodEntry } from '../types';

export function NutritionScreen() {
  const { t, locale } = useI18n();
  const router = useRouter();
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

  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogSlot, setDialogSlot] = useState<MealSlot>('breakfast');
  const [editing, setEditing] = useState<SavedFoodEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SavedFoodEntry | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const totals = sumDayTotals(entries);
  const completion = dayCompletion(entries);

  function openCreate(slot: MealSlot) {
    setEditing(null);
    setDialogSlot(slot);
    setDialogOpen(true);
  }

  function openEdit(entry: SavedFoodEntry) {
    setEditing(entry);
    setDialogSlot(entry.mealSlot);
    setDialogOpen(true);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleteError(null);
    const result = await remove(deleteTarget);
    if (result.error) {
      setDeleteError(t('nutrition.diary.delete.error'));
      return;
    }
    setDeleteTarget(null);
  }

  return (
    <>
      <Screen>
        <PageHeader
          eyebrow={t('nutrition.diary.eyebrow')}
          title={t('nutrition.diary.title')}
          subtitle={t('nutrition.diary.description')}
          action={
            <Button
              label={t('nutrition.diary.openFoods')}
              variant="secondary"
              size="sm"
              icon={<BookOpen size={15} color={colors.text} strokeWidth={2} />}
              onPress={() => router.navigate('/nutrition/foods')}
            />
          }
        />

        <DateNavigator localDate={localDate} today={today} onChange={setLocalDate} />

        {targetLoading ? (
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
          <TargetCard
            target={target}
            totals={totals}
            hideCalories={hideCalories}
            savingPreference={savingPreference}
            onToggleHideCalories={() => void toggleHideCalories()}
          />
        ) : (
          <InlineNotice
            tone="warning"
            title={t('nutrition.diary.missing.title')}
            body={t('nutrition.diary.missing.body')}
            actionLabel={t('nutrition.diary.missing.action')}
            onAction={() => router.navigate('/profile')}
          />
        )}

        <AppText variant="tiny">{t('nutrition.diary.disclaimer')}</AppText>

        {entries.length === 0 ? (
          <InlineNotice
            tone="info"
            title={t('nutrition.diary.completion.title')}
            body={t('nutrition.diary.completion.empty')}
          />
        ) : (
          <InlineNotice
            tone={completion.complete ? 'success' : 'info'}
            title={
              completion.complete
                ? t('nutrition.diary.completion.doneTitle')
                : t('nutrition.diary.completion.title')
            }
            body={
              completion.complete
                ? t('nutrition.diary.completion.doneBody', {
                    entries: completion.entryCount,
                    slots: completion.mealSlots,
                  })
                : t('nutrition.diary.completion.progress', {
                    entries: completion.entryCount,
                    slots: completion.mealSlots,
                  })
            }
          />
        )}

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
          <EmptyState
            icon={<UtensilsCrossed size={30} color={colors.primary} strokeWidth={2} />}
            title={t('nutrition.diary.emptyTitle')}
            body={t('nutrition.diary.emptyBody')}
            actionLabel={t('nutrition.diary.addFirst')}
            onAction={() => openCreate('breakfast')}
          />
        ) : null}

        <View style={styles.meals}>
          {MEAL_SLOTS.map((slot) => (
            <MealSection
              key={slot}
              slot={slot}
              entries={entries.filter((entry) => entry.mealSlot === slot)}
              hideCalories={hideCalories}
              deletingId={deletingId}
              onAdd={() => openCreate(slot)}
              onEdit={openEdit}
              onDelete={(entry) => {
                setDeleteError(null);
                setDeleteTarget(entry);
              }}
            />
          ))}
        </View>
      </Screen>

      <FoodEntryDialog
        visible={dialogOpen}
        saving={saving}
        slot={dialogSlot}
        initial={editing}
        hideCalories={hideCalories}
        onClose={() => setDialogOpen(false)}
        onSubmit={save}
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
  meals: {
    gap: spacing.sm,
  },
});
