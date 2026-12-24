import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatNumber } from '@/shared/i18n/format';
import { colors, fonts, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Dialog } from '@/shared/ui/Dialog';
import { Icon } from '@/shared/ui/Icon';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { SectionHeader } from '@/shared/ui/SectionHeader';
import { TextField } from '@/shared/ui/TextField';
import { exerciseDisplayName, exerciseRowToInfo } from '../lib/exercise';
import { previousSetInBlocks } from '../lib/player';
import { presetFromDraft, summaryOfPreset } from '../lib/workoutPresets';
import {
  createExerciseDraft,
  createSetDraft,
  createWorkoutDraft,
  moveExerciseDraft,
  setTypeLabelKey,
  validateWorkoutDraft,
  type WorkoutValidationError,
} from '../lib/workoutDraft';
import {
  normalizeSetType,
  type ExerciseRow,
  type WorkoutExerciseDraft,
  type WorkoutExerciseInfo,
  type WorkoutPreset,
  type WorkoutPresetSet,
  type WorkoutSetDraft,
} from '../types';
import { ExerciseBlockEditor, type SetFieldError } from './ExerciseBlockEditor';
import { ExerciseMediaRow } from './ExerciseMediaRow';
import { ExercisePickerDialog } from './ExercisePickerDialog';

type BuilderState = {
  mode: 'create' | 'edit';
  presetId: string | null;
  name: string;
  blocks: WorkoutExerciseDraft[];
};

function blocksFromPreset(
  preset: WorkoutPreset,
  resolveExercise: (exercise: WorkoutExerciseInfo) => WorkoutExerciseInfo,
): WorkoutExerciseDraft[] {
  return preset.exercises.map((item) =>
    createExerciseDraft(
      resolveExercise(item.exercise),
      item.sets.length > 0
        ? item.sets.map((set) =>
            createSetDraft({
              weightKg: set.weightKg,
              reps: set.reps,
              completed: true,
              setType: normalizeSetType(set.setType),
            }),
          )
        : [createSetDraft()],
    ),
  );
}

function formatPresetSet(
  set: WorkoutPresetSet,
  locale: 'id' | 'en',
  typeLabel?: string | null,
): string {
  const weightText = set.weightKg.trim();
  const weightNumber = Number(weightText.replace(',', '.'));
  const weight =
    Number.isFinite(weightNumber) && weightText.length > 0
      ? formatNumber(weightNumber, locale, { maximumFractionDigits: 1 })
      : weightText || '—';
  const reps = set.reps.trim() || '—';
  return `${weight} kg × ${reps}${typeLabel ? ` · ${typeLabel}` : ''}`;
}

export function RoutineView({
  presets,
  loading,
  exercises,
  selectedPresetId,
  onSelectPreset,
  onSave,
  onRemove,
  onDuplicate,
  onStart,
}: {
  presets: WorkoutPreset[];
  loading: boolean;
  exercises: ExerciseRow[];
  selectedPresetId: string | null;
  onSelectPreset: (presetId: string | null) => void;
  onSave: (preset: WorkoutPreset) => Promise<{ error: Error | null }>;
  onRemove: (presetId: string) => Promise<{ error: Error | null }>;
  onDuplicate: (preset: WorkoutPreset) => Promise<{ error: Error | null; preset?: WorkoutPreset }>;
  onStart: (preset: WorkoutPreset) => void;
}) {
  const { t, locale } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);
  const [builder, setBuilder] = useState<BuilderState | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [validation, setValidation] = useState<WorkoutValidationError | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [duplicating, setDuplicating] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'warning'; body: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WorkoutPreset | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const selected = presets.find((preset) => preset.id === selectedPresetId) ?? presets[0] ?? null;
  const exerciseById = new Map(exercises.map((row) => [row.id, exerciseRowToInfo(row)]));
  const resolveExercise = (exercise: WorkoutExerciseInfo): WorkoutExerciseInfo =>
    exerciseById.get(exercise.id) ?? exercise;
  const detailExercises = selected
    ? selected.exercises.map((item) => ({
        ...item,
        exercise: resolveExercise(item.exercise),
      }))
    : [];

  function validationText(error: WorkoutValidationError): string {
    switch (error.code) {
      case 'no_exercises':
        return t('training.noExercises');
      case 'no_sets':
        return t('training.noSetsEveryExercise');
      case 'invalid_weight':
        return t('training.invalidWeight');
      case 'invalid_reps':
        return t('training.invalidReps');
    }
  }

  const setErrors: SetFieldError[] = (() => {
    if (!validation) return [];
    if (validation.code === 'invalid_weight') {
      return [
        {
          setId: validation.setDraftId,
          field: 'weight',
          message: t('training.invalidWeight'),
        },
      ];
    }
    if (validation.code === 'invalid_reps') {
      return [
        {
          setId: validation.setDraftId,
          field: 'reps',
          message: t('training.invalidReps'),
        },
      ];
    }
    return [];
  })();

  function startCreate() {
    setBuilder({ mode: 'create', presetId: null, name: '', blocks: [] });
    setMenuOpen(false);
    setValidation(null);
    setNameError(null);
    setSaveError(null);
    setNotice(null);
  }

  function startEdit(preset: WorkoutPreset) {
    setBuilder({
      mode: 'edit',
      presetId: preset.id,
      name: preset.name,
      blocks: blocksFromPreset(preset, resolveExercise),
    });
    setMenuOpen(false);
    setValidation(null);
    setNameError(null);
    setSaveError(null);
    setNotice(null);
  }

  function cancelBuilder() {
    setBuilder(null);
    setValidation(null);
    setNameError(null);
    setSaveError(null);
  }

  function updateBuilder(updater: (current: BuilderState) => BuilderState) {
    setBuilder((current) => (current ? updater(current) : current));
    setValidation(null);
    setSaveError(null);
  }

  function changeSet(blockId: string, setId: string, patch: Partial<WorkoutSetDraft>) {
    updateBuilder((current) => ({
      ...current,
      blocks: current.blocks.map((block) =>
        block.id === blockId
          ? {
              ...block,
              sets: block.sets.map((set) => (set.id === setId ? { ...set, ...patch } : set)),
            }
          : block,
      ),
    }));
  }

  function removeSet(blockId: string, setId: string) {
    updateBuilder((current) => ({
      ...current,
      blocks: current.blocks.map((block) =>
        block.id === blockId
          ? { ...block, sets: block.sets.filter((set) => set.id !== setId) }
          : block,
      ),
    }));
  }

  function copyPreviousSet(blockId: string, setId: string) {
    updateBuilder((current) => {
      const previous = previousSetInBlocks(current.blocks, blockId, setId);
      if (!previous) return current;

      const patch: Partial<WorkoutSetDraft> = {};
      if (previous.weightKg.trim() !== '') patch.weightKg = previous.weightKg;
      if (previous.reps.trim() !== '') patch.reps = previous.reps;
      if (Object.keys(patch).length === 0) return current;

      return {
        ...current,
        blocks: current.blocks.map((block) =>
          block.id === blockId
            ? {
                ...block,
                sets: block.sets.map((set) => (set.id === setId ? { ...set, ...patch } : set)),
              }
            : block,
        ),
      };
    });
  }

  function addSet(blockId: string) {
    updateBuilder((current) => ({
      ...current,
      blocks: current.blocks.map((block) => {
        if (block.id !== blockId) return block;
        const last = block.sets[block.sets.length - 1];
        return {
          ...block,
          sets: [
            ...block.sets,
            createSetDraft({
              weightKg: last?.weightKg ?? '',
              reps: last?.reps ?? '',
              completed: true,
              setType: last?.setType,
            }),
          ],
        };
      }),
    }));
  }

  function removeExercise(blockId: string) {
    updateBuilder((current) => ({
      ...current,
      blocks: current.blocks.filter((block) => block.id !== blockId),
    }));
  }

  function moveExercise(blockId: string, direction: 'up' | 'down') {
    updateBuilder((current) => ({
      ...current,
      blocks: moveExerciseDraft(current.blocks, blockId, direction),
    }));
  }

  function addExercises(selected: ExerciseRow[]) {
    if (selected.length === 0) return;
    updateBuilder((current) => ({
      ...current,
      blocks: [
        ...current.blocks,
        ...selected.map((exercise) =>
          createExerciseDraft(exerciseRowToInfo(exercise), [createSetDraft({ completed: true })]),
        ),
      ],
    }));
    setPickerOpen(false);
  }

  async function saveBuilder() {
    if (!builder || saving) return;
    const trimmedName = builder.name.trim();
    if (!trimmedName) {
      setNameError(t('training.routine.nameRequired'));
      return;
    }
    if (builder.blocks.length === 0) {
      setValidation({ code: 'no_exercises' });
      return;
    }

    const dummy = {
      ...createWorkoutDraft({ localDate: new Date().toISOString().slice(0, 10) }),
      exercises: builder.blocks,
    };
    const check = validateWorkoutDraft(dummy);
    if (check.error) {
      setValidation(check.error);
      return;
    }

    const preset: WorkoutPreset =
      builder.mode === 'edit' && builder.presetId
        ? {
            id: builder.presetId,
            name: trimmedName,
            updatedAt: new Date().toISOString(),
            exercises: builder.blocks.map((block) => ({
              exercise: block.exercise,
              sets: block.sets.map((set) => ({
                weightKg: set.weightKg,
                reps: set.reps,
                setType: normalizeSetType(set.setType),
              })),
            })),
          }
        : presetFromDraft(dummy, trimmedName);

    setSaving(true);
    const result = await onSave(preset);
    setSaving(false);
    if (result.error) {
      setSaveError(t('training.routine.error'));
      return;
    }

    setBuilder(null);
    setValidation(null);
    setSaveError(null);
    onSelectPreset(preset.id);
    setNotice({
      tone: 'success',
      body: t('training.routine.saved', { name: preset.name }),
    });
  }

  async function duplicateSelected() {
    if (!selected || duplicating) return;
    const sourceName = selected.name;
    setDuplicating(true);
    const result = await onDuplicate(selected);
    setDuplicating(false);
    if (result.error) {
      setNotice({ tone: 'warning', body: t('training.routine.error') });
      return;
    }
    if (result.preset) onSelectPreset(result.preset.id);
    setNotice({
      tone: 'success',
      body: t('training.routine.duplicated', {
        name: result.preset?.name ?? sourceName,
      }),
    });
  }

  async function confirmDelete() {
    if (!deleteTarget || deleting) return;
    const target = deleteTarget;
    setDeleting(true);
    setDeleteError(null);
    const result = await onRemove(target.id);
    setDeleting(false);
    if (result.error) {
      setDeleteError(t('training.routine.error'));
      return;
    }
    setDeleteTarget(null);
    onSelectPreset(null);
    setNotice({
      tone: 'success',
      body: t('training.routine.deleted', { name: target.name }),
    });
  }

  const deleteDialog = (
    <Dialog
      visible={Boolean(deleteTarget)}
      title={t('training.routine.deleteTitle')}
      subtitle={t('training.routine.deleteBody', { name: deleteTarget?.name ?? '' })}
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
            label={t('training.routine.delete')}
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
  );

  if (builder) {
    return (
      <View style={styles.root}>
        <View style={styles.builderHead}>
          <Pressable
            onPress={cancelBuilder}
            disabled={saving}
            accessibilityRole="button"
            accessibilityLabel={t('training.routine.back')}
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          >
            <Icon name="arrow-left" size={16} color={colors.textMuted} strokeWidth={2} />
            <AppText variant="smallStrong" tone="muted">
              {t('training.routine.back')}
            </AppText>
          </Pressable>
          <AppText variant="eyebrow" tone="primary">
            {t('training.routine.eyebrow')}
          </AppText>
          <AppText variant="h2">
            {builder.mode === 'edit' ? t('training.routine.editTitle') : t('training.routine.new')}
          </AppText>
        </View>

        <Card style={styles.builderCard}>
          <TextField
            label={t('training.routine.nameLabel')}
            value={builder.name}
            onChangeText={(name) => {
              updateBuilder((current) => ({ ...current, name }));
              setNameError(null);
            }}
            placeholder={t('training.routine.namePlaceholder')}
            error={nameError ?? undefined}
            maxLength={60}
          />

          {validation ? <InlineNotice tone="danger" body={validationText(validation)} /> : null}
          {saveError ? <InlineNotice tone="danger" body={saveError} /> : null}

          <View style={styles.exerciseSection}>
            <SectionHeader
              title={t('training.routine.exercisesTitle')}
              actionLabel={t('training.routine.addExercise')}
              onAction={() => setPickerOpen(true)}
            />

            {builder.blocks.length === 0 ? (
              <View style={styles.emptyExercises}>
                <Icon name="train" size={24} color={colors.textDim} strokeWidth={1.8} />
                <AppText variant="small" tone="muted" style={styles.emptyText}>
                  {t('training.routine.emptyExercises')}
                </AppText>
                <Button
                  label={t('training.routine.addExercise')}
                  variant="secondary"
                  size="sm"
                  onPress={() => setPickerOpen(true)}
                  icon={<Icon name="plus" size={16} color={colors.text} strokeWidth={2.2} />}
                />
              </View>
            ) : (
              <View style={styles.blocks}>
                {builder.blocks.map((block, blockIndex) => (
                  <ExerciseBlockEditor
                    key={block.id}
                    block={block}
                    errors={setErrors}
                    quickAdd
                    canCopyPreviousSet={(setId) =>
                      Boolean(previousSetInBlocks(builder.blocks, block.id, setId))
                    }
                    onChangeSet={(setId, patch) => changeSet(block.id, setId, patch)}
                    onCopyPreviousSet={(setId) => copyPreviousSet(block.id, setId)}
                    onRemoveSet={(setId) => removeSet(block.id, setId)}
                    onAddSet={() => addSet(block.id)}
                    onRemoveExercise={() => removeExercise(block.id)}
                    canMoveUp={blockIndex > 0}
                    canMoveDown={blockIndex < builder.blocks.length - 1}
                    onMoveExercise={(direction) => moveExercise(block.id, direction)}
                  />
                ))}
                <Button
                  label={t('training.routine.addExercise')}
                  variant="secondary"
                  onPress={() => setPickerOpen(true)}
                  fullWidth
                  icon={<Icon name="plus" size={17} color={colors.text} strokeWidth={2.2} />}
                />
              </View>
            )}
          </View>

          <View style={styles.builderActions}>
            <Button
              label={t('common.cancel')}
              variant="ghost"
              onPress={cancelBuilder}
              disabled={saving}
            />
            <Button
              label={saving ? t('training.routine.saving') : t('training.routine.save')}
              onPress={() => void saveBuilder()}
              loading={saving}
              disabled={saving}
              icon={<Icon name="save" size={16} color={colors.onPrimary} strokeWidth={2} />}
            />
          </View>
        </Card>

        <ExercisePickerDialog
          visible={pickerOpen}
          exercises={exercises}
          usedExerciseIds={builder.blocks.map((block) => block.exercise.id)}
          onSelect={addExercises}
          onClose={() => setPickerOpen(false)}
        />
        {deleteDialog}
      </View>
    );
  }

  const selectedMeta = selected ? summaryOfPreset(selected) : null;

  return (
    <View style={styles.root}>
      <View style={styles.dropdownWrap}>
        <Pressable
          onPress={() => setMenuOpen((current) => !current)}
          accessibilityRole="button"
          accessibilityLabel={t('training.routine.selectLabel')}
          accessibilityState={{ expanded: menuOpen }}
          style={({ pressed }) => [styles.dropdownButton, pressed && styles.pressed]}
        >
          <View style={styles.dropdownIcon}>
            <Icon name="routines" size={18} color={colors.primary} strokeWidth={2} />
          </View>
          <View style={styles.dropdownText}>
            <AppText variant="tiny" tone="muted">
              {t('training.routine.selectLabel')}
            </AppText>
            <AppText variant="smallStrong" numberOfLines={1}>
              {selected ? selected.name : t('training.routine.selectEmpty')}
            </AppText>
          </View>
          <View style={[styles.chevron, menuOpen ? { transform: [{ rotate: '180deg' }] } : null]}>
            <Icon name="chevron-down" size={18} color={colors.textMuted} strokeWidth={2} />
          </View>
        </Pressable>

        {menuOpen ? (
          <View style={styles.menu}>
            {presets.map((preset) => {
              const meta = summaryOfPreset(preset);
              const active = preset.id === selected?.id;
              return (
                <Pressable
                  key={preset.id}
                  onPress={() => {
                    onSelectPreset(preset.id);
                    setMenuOpen(false);
                    setNotice(null);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={t('training.presets.useNamed', { name: preset.name })}
                  style={({ pressed }) => [
                    styles.menuRow,
                    active && styles.menuRowActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.menuText}>
                    <AppText variant="smallStrong" numberOfLines={1}>
                      {preset.name}
                    </AppText>
                    <AppText variant="tiny" tone="muted">
                      {t('training.routine.meta', {
                        exercises: meta.exerciseCount,
                        sets: meta.setCount,
                      })}
                    </AppText>
                  </View>
                  {active ? (
                    <Icon name="check" size={17} color={colors.primary} strokeWidth={2.4} />
                  ) : null}
                </Pressable>
              );
            })}
            {presets.length > 0 ? <View style={styles.menuDivider} /> : null}
            <Pressable
              onPress={startCreate}
              accessibilityRole="button"
              accessibilityLabel={t('training.routine.new')}
              style={({ pressed }) => [styles.menuNew, pressed && styles.pressed]}
            >
              <Icon name="plus" size={16} color={colors.primary} strokeWidth={2.4} />
              <AppText variant="smallStrong" tone="primary">
                {t('training.routine.new')}
              </AppText>
            </Pressable>
          </View>
        ) : null}
      </View>

      {notice ? <InlineNotice tone={notice.tone} body={notice.body} /> : null}

      {loading ? (
        <AppText variant="small" tone="muted">
          {t('common.loading')}
        </AppText>
      ) : !selected ? (
        <Card style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Icon name="routines" size={24} color={colors.primary} strokeWidth={1.9} />
          </View>
          <AppText variant="h3">{t('training.routine.empty')}</AppText>
          <AppText variant="small" tone="muted" style={styles.emptyText}>
            {t('training.routine.emptyBody')}
          </AppText>
          <Button
            label={t('training.routine.create')}
            onPress={startCreate}
            icon={<Icon name="plus" size={16} color={colors.onPrimary} strokeWidth={2.4} />}
          />
        </Card>
      ) : (
        <Card style={styles.detailCard}>
          <View style={styles.detailHead}>
            <View style={styles.detailTitleWrap}>
              <AppText variant="eyebrow" tone="primary">
                {t('training.routine.eyebrow')}
              </AppText>
              <AppText variant="h2">{selected.name}</AppText>
              <AppText variant="tiny" tone="muted">
                {t('training.routine.meta', {
                  exercises: selectedMeta?.exerciseCount ?? 0,
                  sets: selectedMeta?.setCount ?? 0,
                })}
              </AppText>
            </View>
          </View>

          <View style={styles.presetList}>
            {detailExercises.map((item, index) => (
              <View key={`${item.exercise.id}-${index}`} style={styles.presetItem}>
                <View style={styles.presetItemHead}>
                  <AppText variant="smallStrong" numberOfLines={2} style={styles.presetItemTitle}>
                    {exerciseDisplayName(item.exercise, locale)}
                  </AppText>
                  <AppText variant="tiny" tone="muted">
                    {t('training.setCount', { count: item.sets.length })}
                  </AppText>
                </View>
                <ExerciseMediaRow exercise={item.exercise} compact />
                {item.sets.length === 0 ? (
                  <AppText variant="tiny" tone="muted">
                    {t('training.routine.noSets')}
                  </AppText>
                ) : (
                  <View style={styles.setChips}>
                    {item.sets.map((set, setIndex) => {
                      const setType = normalizeSetType(set.setType);
                      return (
                        <View key={setIndex} style={styles.setChip}>
                          <AppText style={styles.setChipIndex}>
                            {String(setIndex + 1).padStart(2, '0')}
                          </AppText>
                          <AppText style={styles.setChipText}>
                            {formatPresetSet(
                              set,
                              locale,
                              setType === 'working' ? null : t(setTypeLabelKey(setType)),
                            )}
                          </AppText>
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>
            ))}
          </View>

          <View style={styles.detailActions}>
            <Button
              label={t('training.routine.start')}
              onPress={() => onStart(selected)}
              fullWidth
              icon={<Icon name="play" size={17} color={colors.onPrimary} strokeWidth={2.2} />}
            />
            <View style={styles.secondaryActions}>
              <Button
                label={t('training.routine.edit')}
                variant="secondary"
                size="sm"
                onPress={() => startEdit(selected)}
                icon={<Icon name="edit" size={15} color={colors.text} strokeWidth={2} />}
              />
              <Button
                label={t('training.routine.duplicate')}
                variant="secondary"
                size="sm"
                onPress={() => void duplicateSelected()}
                loading={duplicating}
                disabled={duplicating}
              />
              <Button
                label={t('training.routine.delete')}
                variant="ghost"
                size="sm"
                onPress={() => {
                  setDeleteError(null);
                  setDeleteTarget(selected);
                }}
                icon={<Icon name="trash" size={15} color={colors.textMuted} strokeWidth={2} />}
              />
            </View>
          </View>
        </Card>
      )}

      {deleteDialog}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: spacing.md,
  },
  dropdownWrap: {
    gap: spacing.xs,
  },
  dropdownButton: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  dropdownIcon: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
    backgroundColor: colors.limeSurface,
  },
  dropdownText: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  chevron: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menu: {
    gap: 2,
    padding: spacing.xs,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceRaised,
  },
  menuRow: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    borderRadius: radii.md,
  },
  menuRowActive: {
    backgroundColor: colors.limeSurface,
  },
  menuText: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  menuDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 2,
  },
  menuNew: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.md,
  },
  pressed: {
    opacity: 0.82,
  },
  emptyCard: {
    alignItems: 'flex-start',
    gap: spacing.xs,
    padding: spacing.lg,
  },
  emptyIcon: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: colors.limeSurface,
    borderWidth: 1,
    borderColor: 'rgba(216, 251, 103, 0.24)',
    marginBottom: 2,
  },
  emptyText: {
    maxWidth: 420,
    marginBottom: spacing.xs,
  },
  detailCard: {
    gap: spacing.md,
  },
  detailHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  detailTitleWrap: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  presetList: {
    gap: spacing.sm,
  },
  presetItem: {
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
  },
  presetItemHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  presetItemTitle: {
    flex: 1,
    minWidth: 0,
  },
  setChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  setChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  setChipIndex: {
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    lineHeight: 15,
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  setChipText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 11,
    lineHeight: 15,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  detailActions: {
    gap: spacing.xs,
  },
  secondaryActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  builderHead: {
    gap: 2,
  },
  backButton: {
    alignSelf: 'flex-start',
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 4,
    marginLeft: -4,
  },
  builderCard: {
    gap: spacing.md,
  },
  exerciseSection: {
    gap: spacing.sm,
  },
  blocks: {
    gap: spacing.sm,
  },
  emptyExercises: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
  },
  builderActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
