import { Image } from 'expo-image';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@/shared/ui/Icon';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type ScrollViewInstance,
} from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, fonts, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { TextField } from '@/shared/ui/TextField';
import {
  availableExerciseMuscleKeys,
  exerciseDisplayName,
  filterExerciseCatalog,
} from '../lib/exercise';
import type { ExerciseRow } from '../types';

export function ExercisePickerDialog({
  visible,
  exercises,
  usedExerciseIds,
  onSelect,
  onClose,
}: {
  visible: boolean;
  exercises: ExerciseRow[];
  usedExerciseIds: string[];
  onSelect: (exercises: ExerciseRow[]) => void;
  onClose: () => void;
}) {
  const { t, locale } = useI18n();
  const { height: windowHeight } = useWindowDimensions();
  const [search, setSearch] = useState('');
  const [muscleKeys, setMuscleKeys] = useState<string[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [railX, setRailX] = useState(0);
  const [railViewport, setRailViewport] = useState(0);
  const [railContent, setRailContent] = useState(0);
  const railRef = useRef<ScrollViewInstance | null>(null);

  useEffect(() => {
    if (!visible) return;
    setSearch('');
    setMuscleKeys([]);
    setSelectedIds([]);
    setRailX(0);
    railRef.current?.scrollTo({ x: 0, animated: false });
  }, [visible]);

  const muscleOptions = useMemo(() => {
    const keys = availableExerciseMuscleKeys(exercises);
    return keys.sort((left, right) => {
      const leftLabel = t(`training.muscles.${left}`);
      const rightLabel = t(`training.muscles.${right}`);
      return leftLabel.localeCompare(rightLabel, locale);
    });
  }, [exercises, locale, t]);

  const filtered = useMemo(
    () => filterExerciseCatalog(exercises, { search, muscleKeys }),
    [exercises, search, muscleKeys],
  );

  const selectedExercises = useMemo(() => {
    const used = new Set(usedExerciseIds);
    const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));
    return selectedIds
      .filter((id) => !used.has(id))
      .map((id) => byId.get(id))
      .filter((exercise): exercise is ExerciseRow => Boolean(exercise));
  }, [exercises, selectedIds, usedExerciseIds]);

  const railStep = Math.max(180, railViewport * 0.72);
  const canScrollLeft = railX > 2;
  const canScrollRight = railViewport > 0 && railX + railViewport < railContent - 2;
  // Sisakan ruang untuk header dialog, search, filter otot, footer, dan margin viewport.
  const listMaxHeight = Math.max(140, Math.min(320, windowHeight - 390));

  const addLabel =
    selectedExercises.length === 0
      ? t('training.addExercise')
      : selectedExercises.length === 1
        ? t('training.addSelectedOne')
        : t('training.addSelectedMany', { count: selectedExercises.length });

  function scrollMuscleRail(direction: -1 | 1) {
    const max = Math.max(0, railContent - railViewport);
    const next = Math.min(max, Math.max(0, railX + direction * railStep));
    railRef.current?.scrollTo({ x: next, animated: true });
  }

  function toggleMuscleKey(key: string) {
    setMuscleKeys((current) =>
      current.includes(key) ? current.filter((value) => value !== key) : [...current, key],
    );
  }

  function toggleExercise(exercise: ExerciseRow) {
    if (usedExerciseIds.includes(exercise.id)) return;
    setSelectedIds((current) =>
      current.includes(exercise.id)
        ? current.filter((id) => id !== exercise.id)
        : [...current, exercise.id],
    );
  }

  function addSelected() {
    if (selectedExercises.length === 0) return;
    onSelect(selectedExercises);
  }

  return (
    <Dialog
      visible={visible}
      title={t('training.chooseExercise')}
      subtitle={t('training.chooseExerciseBody')}
      onClose={onClose}
      footer={
        <>
          <Button
            label={t('common.close')}
            variant="ghost"
            onPress={onClose}
            testID="exercise-picker-close"
          />
          <Button
            label={addLabel}
            onPress={addSelected}
            disabled={selectedExercises.length === 0}
            testID="exercise-picker-add"
            icon={
              selectedExercises.length > 0 ? (
                <Icon name="plus" size={16} color={colors.onPrimary} strokeWidth={2.4} />
              ) : undefined
            }
          />
        </>
      }
    >
      <TextField
        label={t('common.search')}
        value={search}
        onChangeText={setSearch}
        placeholder={t('training.searchExercise')}
        autoCapitalize="none"
        autoCorrect={false}
        icon={<Icon name="search" size={18} color={colors.textDim} strokeWidth={2} />}
      />

      <View style={styles.muscleFilter}>
        <View style={styles.muscleFilterHead}>
          <View style={styles.muscleFilterTitle}>
            <Icon name="target" size={14} color={colors.primary} strokeWidth={2} />
            <AppText variant="tiny" tone="muted" style={styles.muscleFilterLabel}>
              {t('training.muscleFilterLabel')}
            </AppText>
          </View>
          <AppText
            variant="tiny"
            tone="dim"
            accessibilityLabel={t('training.muscleFilterResultCountA11y', {
              shown: filtered.length,
              total: exercises.length,
            })}
          >
            {t('training.muscleFilterResultCount', {
              shown: filtered.length,
              total: exercises.length,
            })}
          </AppText>
        </View>

        <View style={styles.muscleRailRow}>
          <Pressable
            onPress={() => scrollMuscleRail(-1)}
            disabled={!canScrollLeft}
            accessibilityRole="button"
            accessibilityLabel={t('training.scrollMuscleFiltersLeft')}
            accessibilityState={{ disabled: !canScrollLeft }}
            testID="exercise-muscle-rail-prev"
            style={({ pressed }) => [
              styles.railButton,
              !canScrollLeft && styles.railButtonDisabled,
              pressed && canScrollLeft && styles.railButtonPressed,
            ]}
          >
            <Icon
              name="arrow-left"
              size={15}
              color={canScrollLeft ? colors.text : colors.textDim}
              strokeWidth={2.2}
            />
          </Pressable>

          <ScrollView
            ref={railRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            scrollEventThrottle={16}
            onScroll={(event) => setRailX(event.nativeEvent.contentOffset.x)}
            onLayout={(event) => setRailViewport(event.nativeEvent.layout.width)}
            onContentSizeChange={(width) => setRailContent(width)}
            style={styles.muscleRail}
            contentContainerStyle={styles.muscleRailContent}
          >
            <Pressable
              onPress={() => setMuscleKeys([])}
              accessibilityRole="checkbox"
              accessibilityLabel={t('training.muscleFilterAllA11y')}
              accessibilityState={{ checked: muscleKeys.length === 0 }}
              aria-checked={muscleKeys.length === 0}
              testID="exercise-muscle-filter-all"
              style={({ pressed }) => [
                styles.muscleChip,
                muscleKeys.length === 0 && styles.muscleChipActive,
                pressed && styles.muscleChipPressed,
              ]}
            >
              <AppText
                style={[
                  styles.muscleChipText,
                  muscleKeys.length === 0 && styles.muscleChipTextActive,
                ]}
              >
                {t('training.muscleFilterAll')}
              </AppText>
            </Pressable>

            {muscleOptions.map((key) => {
              const label = t(`training.muscles.${key}`);
              const selected = muscleKeys.includes(key);
              return (
                <Pressable
                  key={key}
                  onPress={() => toggleMuscleKey(key)}
                  accessibilityRole="checkbox"
                  accessibilityLabel={t('training.muscleFilterA11y', { muscle: label })}
                  accessibilityState={{ checked: selected }}
                  aria-checked={selected}
                  testID={`exercise-muscle-filter-${key}`}
                  style={({ pressed }) => [
                    styles.muscleChip,
                    selected && styles.muscleChipActive,
                    pressed && styles.muscleChipPressed,
                  ]}
                >
                  <AppText style={[styles.muscleChipText, selected && styles.muscleChipTextActive]}>
                    {label}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>

          <Pressable
            onPress={() => scrollMuscleRail(1)}
            disabled={!canScrollRight}
            accessibilityRole="button"
            accessibilityLabel={t('training.scrollMuscleFiltersRight')}
            accessibilityState={{ disabled: !canScrollRight }}
            testID="exercise-muscle-rail-next"
            style={({ pressed }) => [
              styles.railButton,
              !canScrollRight && styles.railButtonDisabled,
              pressed && canScrollRight && styles.railButtonPressed,
            ]}
          >
            <Icon
              name="arrow-right"
              size={15}
              color={canScrollRight ? colors.text : colors.textDim}
              strokeWidth={2.2}
            />
          </Pressable>
        </View>
      </View>

      {filtered.length === 0 ? (
        <AppText variant="small" tone="muted" style={styles.empty}>
          {muscleKeys.length > 0
            ? t('training.noExerciseResultsFilter')
            : t('training.noExerciseResults')}
        </AppText>
      ) : (
        <ScrollView
          style={[styles.list, { maxHeight: listMaxHeight }]}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
        >
          {filtered.map((exercise) => {
            const used = usedExerciseIds.includes(exercise.id);
            const selected = !used && selectedIds.includes(exercise.id);
            const liftKey = exercise.lift_key;

            return (
              <Pressable
                key={exercise.id}
                onPress={() => toggleExercise(exercise)}
                disabled={used}
                accessibilityRole="checkbox"
                accessibilityLabel={exerciseDisplayName(
                  { nameEn: exercise.name_en, nameId: exercise.name_id },
                  locale,
                )}
                accessibilityState={{ checked: selected, disabled: used }}
                aria-checked={selected}
                testID={`exercise-option-${exercise.slug}`}
                style={({ pressed }) => [
                  styles.row,
                  selected && styles.rowSelected,
                  pressed && !used ? styles.rowPressed : null,
                  used ? styles.rowUsed : null,
                ]}
              >
                <View style={styles.thumb}>
                  {exercise.gif_url ? (
                    <Image
                      source={{ uri: exercise.gif_url }}
                      style={styles.thumbImage}
                      contentFit="cover"
                      transition={120}
                      loading="eager"
                      accessibilityIgnoresInvertColors
                    />
                  ) : (
                    <Icon name="train" size={18} color={colors.textDim} strokeWidth={1.9} />
                  )}
                </View>
                <View style={styles.rowText}>
                  <AppText variant="smallStrong">
                    {exerciseDisplayName(
                      { nameEn: exercise.name_en, nameId: exercise.name_id },
                      locale,
                    )}
                  </AppText>
                  <AppText variant="tiny">
                    {t(`training.categories.${exercise.category}`)}
                    {exercise.is_compound ? ` · ${t('training.compound')}` : ''}
                  </AppText>
                </View>
                {liftKey ? <Badge label={t(`training.lifts.${liftKey}`)} tone="primary" /> : null}
                {used ? <Badge label={t('training.added')} tone="neutral" /> : null}
                {!used ? (
                  <View style={[styles.check, selected && styles.checkSelected]}>
                    {selected ? (
                      <Icon name="check" size={14} color={colors.onPrimary} strokeWidth={2.6} />
                    ) : null}
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </Dialog>
  );
}

const styles = StyleSheet.create({
  muscleFilter: {
    gap: spacing.xs,
  },
  muscleFilterHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  muscleFilterTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  muscleFilterLabel: {
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  muscleRailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  railButton: {
    width: 32,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
  },
  railButtonPressed: {
    backgroundColor: colors.surfaceRaised,
  },
  railButtonDisabled: {
    opacity: 0.45,
  },
  muscleRail: {
    flex: 1,
    minWidth: 0,
  },
  muscleRailContent: {
    alignItems: 'center',
    gap: 6,
    paddingRight: 2,
  },
  muscleChip: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
  },
  muscleChipActive: {
    borderColor: 'rgba(216, 251, 103, 0.42)',
    backgroundColor: colors.limeSurface,
  },
  muscleChipPressed: {
    backgroundColor: colors.surfaceRaised,
  },
  muscleChipText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    lineHeight: 16,
    color: colors.textMuted,
  },
  muscleChipTextActive: {
    color: colors.primary,
  },
  list: {
    flexGrow: 0,
    flexShrink: 1,
  },
  listContent: {
    gap: spacing.xs,
    paddingRight: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 58,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
  },
  rowSelected: {
    borderColor: 'rgba(216, 251, 103, 0.42)',
    backgroundColor: colors.limeSurfaceSoft,
  },
  rowPressed: {
    backgroundColor: colors.surfaceRaised,
  },
  rowUsed: {
    opacity: 0.55,
  },
  thumb: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  check: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceSunken,
  },
  checkSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  empty: {
    paddingVertical: spacing.md,
  },
});
