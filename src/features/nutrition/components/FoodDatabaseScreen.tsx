import { useRouter } from 'expo-router';
import { Icon } from '@/shared/ui/Icon';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { EmptyState } from '@/shared/ui/EmptyState';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { PageHeader } from '@/shared/ui/PageHeader';
import { Screen, useResponsive } from '@/shared/ui/Screen';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { TextField } from '@/shared/ui/TextField';
import { FoodAttribution } from './FoodAttribution';
import { FoodCard } from './FoodCard';
import { CustomFoodDialog } from './CustomFoodDialog';
import { useFoodSearch } from '../hooks/useFoodSearch';
import { foodMatchesFilter, foodName } from '../lib/food';
import type { FoodFilter, SavedFood } from '../types';

const FILTERS: FoodFilter[] = ['all', 'usda', 'recipe', 'openfoodfacts', 'fatsecret', 'custom'];

export function FoodDatabaseScreen() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { isDesktop } = useResponsive();
  const [filter, setFilter] = useState<FoodFilter>('all');
  const { query, setQuery, foods, loading, saving, error, refresh, create, remove } =
    useFoodSearch(filter);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SavedFood | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const visibleFoods = useMemo(
    () => foods.filter((food) => foodMatchesFilter(food, filter)),
    [filter, foods],
  );

  async function confirmDelete() {
    if (!deleteTarget || deleting) return;

    setDeleting(true);
    setDeleteError(null);
    const result = await remove(deleteTarget);
    setDeleting(false);

    if (result.error) {
      setDeleteError(t('nutrition.deleteError'));
      return;
    }
    setDeleteTarget(null);
  }

  return (
    <>
      <Screen>
        <PageHeader
          eyebrow={t('nutrition.eyebrow')}
          title={t('nutrition.title')}
          subtitle={t('nutrition.description')}
          action={
            <View style={styles.actions}>
              <Button
                label={t('nutrition.backToDiary')}
                variant="ghost"
                icon={
                  <Icon name="arrow-left" size={17} color={colors.textMuted} strokeWidth={2.2} />
                }
                onPress={() => router.navigate('/nutrition')}
              />
              <Button
                label={t('nutrition.addFood')}
                icon={<Icon name="plus" size={17} color={colors.onPrimary} strokeWidth={2.4} />}
                onPress={() => setDialogOpen(true)}
              />
            </View>
          }
        />

        <View style={styles.controls}>
          <TextField
            label={t('nutrition.searchLabel')}
            value={query}
            onChangeText={setQuery}
            placeholder={t('nutrition.searchPlaceholder')}
            icon={<Icon name="search" size={18} color={colors.textDim} strokeWidth={2} />}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterScroll}
          >
            <SegmentedControl
              options={FILTERS.map((value) => ({
                value,
                label: t(`nutrition.filters.${value}`),
              }))}
              value={filter}
              onChange={setFilter}
              label={t('nutrition.filtersLabel')}
              size={isDesktop ? 'md' : 'sm'}
              fullWidth={isDesktop}
            />
          </ScrollView>
        </View>

        <View style={styles.resultsHead}>
          <AppText variant="tiny">
            {loading
              ? t('nutrition.loading')
              : t('nutrition.resultCount', { count: visibleFoods.length })}
          </AppText>
        </View>

        {error ? (
          <InlineNotice
            tone="danger"
            body={t('nutrition.error')}
            actionLabel={t('nutrition.retry')}
            onAction={() => void refresh(query)}
          />
        ) : loading && visibleFoods.length === 0 ? (
          <AppText variant="small" tone="muted">
            {t('nutrition.loading')}
          </AppText>
        ) : visibleFoods.length === 0 ? (
          <EmptyState
            icon={<Icon name="search-x" size={30} color={colors.primary} strokeWidth={2} />}
            title={t('nutrition.emptyTitle')}
            body={t('nutrition.emptyBody')}
            actionLabel={t('nutrition.addFood')}
            onAction={() => setDialogOpen(true)}
          />
        ) : (
          <View style={styles.list}>
            {visibleFoods.map((food) => (
              <FoodCard
                key={food.id}
                food={food}
                onDelete={
                  food.isCustom
                    ? () => {
                        setDeleteError(null);
                        setDeleteTarget(food);
                      }
                    : undefined
                }
              />
            ))}
          </View>
        )}

        <FoodAttribution />
      </Screen>

      <CustomFoodDialog
        visible={dialogOpen}
        saving={saving}
        onClose={() => setDialogOpen(false)}
        onSubmit={create}
      />

      <Dialog
        visible={Boolean(deleteTarget)}
        title={t('nutrition.deleteTitle')}
        subtitle={
          deleteTarget
            ? t('nutrition.deleteBody', { name: foodName(deleteTarget, locale) })
            : undefined
        }
        onClose={() => setDeleteTarget(null)}
        dismissible={!deleting}
        footer={
          <>
            <Button
              label={t('common.cancel')}
              variant="ghost"
              onPress={() => setDeleteTarget(null)}
              disabled={deleting}
            />
            <Button
              label={deleting ? t('nutrition.deleting') : t('nutrition.deleteFood')}
              variant="danger"
              onPress={() => void confirmDelete()}
              loading={deleting}
              disabled={deleting}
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
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  controls: {
    gap: spacing.sm,
  },
  filterScroll: {
    flexGrow: 0,
  },
  resultsHead: {
    marginTop: -spacing.xs,
  },
  list: {
    gap: spacing.sm,
  },
});
