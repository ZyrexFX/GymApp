import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useAuth } from '@/shared/auth/AuthProvider';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatDate, formatNumber, toLocalDateString } from '@/shared/i18n/format';
import { colors, fonts, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { Icon } from '@/shared/ui/Icon';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { PageHeader } from '@/shared/ui/PageHeader';
import { Screen, useResponsive } from '@/shared/ui/Screen';
import { useBodyWeight } from '../hooks/useBodyWeight';
import { useWorkoutDrafts } from '../hooks/useWorkoutDrafts';
import { useWorkoutPresets } from '../hooks/useWorkoutPresets';
import { useWorkoutSessions } from '../hooks/useWorkoutSessions';
import { useExercises } from '../hooks/useExercises';
import { exerciseRowToInfo } from '../lib/exercise';
import { applyPresetToDraft, presetFromDraft } from '../lib/workoutPresets';
import { listWorkoutDrafts, removeWorkoutDraft, writeWorkoutDraft } from '../lib/workoutStorage';
import { pushWorkoutDraft } from '../lib/workoutApi';
import {
  createExerciseDraft,
  createSetDraft,
  createWorkoutDraft,
  summaryOfDraft,
  touchWorkoutDraft,
  validateWorkoutDraft,
  type WorkoutValidationError,
} from '../lib/workoutDraft';
import type {
  ExerciseRow,
  SavedWorkout,
  WorkoutDraft,
  WorkoutPreset,
  WorkoutSetDraft,
} from '../types';
import { CardioSection } from './CardioSection';
import { ExerciseBlockEditor, type SetFieldError } from './ExerciseBlockEditor';
import { ExercisePickerDialog } from './ExercisePickerDialog';
import { PresetLibrary } from './PresetLibrary';
import { PresetNameDialog } from './PresetNameDialog';
import { PresetPanel } from './PresetPanel';
import { PresetPickerDialog } from './PresetPickerDialog';
import { WeightPanel } from './WeightPanel';
import { WorkoutDraftCard } from './WorkoutDraftCard';
import { WorkoutSessionCard } from './WorkoutSessionCard';

export function TrainingScreen() {
  const { t, locale } = useI18n();
  const { profile } = useAuth();
  const router = useRouter();
  const { isDesktop } = useResponsive();
  const timezone = profile?.timezone ?? 'UTC';
  const today = toLocalDateString(new Date(), timezone);

  const weight = useBodyWeight();
  const { exercises } = useExercises();
  const presets = useWorkoutPresets();
  const {
    sessions,
    loading: sessionsLoading,
    error: sessionsError,
    refresh: refreshSessions,
    remove: removeSession,
  } = useWorkoutSessions();
  const {
    drafts,
    syncing,
    error: draftError,
    syncDraft,
    syncAll,
    discard,
  } = useWorkoutDrafts();

  const [draft, setDraft] = useState<WorkoutDraft | null>(null);
  const [loadingDraft, setLoadingDraft] = useState(true);
  const [validation, setValidation] = useState<WorkoutValidationError | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [savedSummary, setSavedSummary] = useState<ReturnType<typeof summaryOfDraft> | null>(null);
  const [storageError, setStorageError] = useState(false);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [presetPickerOpen, setPresetPickerOpen] = useState(false);
  const [presetCreateOpen, setPresetCreateOpen] = useState(false);
  const [presetEditing, setPresetEditing] = useState<WorkoutPreset | null>(null);
  const [presetDelete, setPresetDelete] = useState<WorkoutPreset | null>(null);
  const [presetSaving, setPresetSaving] = useState(false);
  const [presetNotice, setPresetNotice] = useState<string | null>(null);
  const [presetNoticeTone, setPresetNoticeTone] = useState<'success' | 'warning'>('success');

  const [deleteTarget, setDeleteTarget] = useState<SavedWorkout | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);

  const initialized = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const queuePersist = useCallback((next: WorkoutDraft) => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    if (next.exercises.length === 0) return;

    saveTimer.current = setTimeout(() => {
      void writeWorkoutDraft(next)
        .then(() => setStorageError(false))
        .catch(() => setStorageError(true));
    }, 400);
  }, []);

  useEffect(
    () => () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    void (async () => {
      try {
        const stored = await listWorkoutDrafts();
        const todays = stored.find((item) => item.localDate === today);
        setDraft(todays ?? createWorkoutDraft({ localDate: today }));
      } catch {
        setStorageError(true);
        setDraft(createWorkoutDraft({ localDate: today }));
      } finally {
        setLoadingDraft(false);
      }
    })();
  }, [today]);

  function updateDraft(updater: (current: WorkoutDraft) => WorkoutDraft) {
    setDraft((current) => {
      if (!current) return current;
      const next = touchWorkoutDraft(updater(current));
      queuePersist(next);
      return next;
    });
    setValidation(null);
    setSaveNotice(null);
  }

  function changeSet(exerciseDraftId: string, setId: string, patch: Partial<WorkoutSetDraft>) {
    updateDraft((current) => ({
      ...current,
      exercises: current.exercises.map((block) =>
        block.id === exerciseDraftId
          ? {
              ...block,
              sets: block.sets.map((set) => (set.id === setId ? { ...set, ...patch } : set)),
            }
          : block,
      ),
    }));
  }

  function removeSet(exerciseDraftId: string, setId: string) {
    updateDraft((current) => ({
      ...current,
      exercises: current.exercises.map((block) =>
        block.id === exerciseDraftId
          ? { ...block, sets: block.sets.filter((set) => set.id !== setId) }
          : block,
      ),
    }));
  }

  function addSet(exerciseDraftId: string) {
    updateDraft((current) => ({
      ...current,
      exercises: current.exercises.map((block) => {
        if (block.id !== exerciseDraftId) return block;
        const last = block.sets[block.sets.length - 1];
        return {
          ...block,
          sets: [
            ...block.sets,
            createSetDraft({
              weightKg: last?.weightKg ?? '',
              reps: last?.reps ?? '',
              completed: true,
            }),
          ],
        };
      }),
    }));
  }

  function removeExercise(exerciseDraftId: string) {
    updateDraft((current) => ({
      ...current,
      exercises: current.exercises.filter((block) => block.id !== exerciseDraftId),
    }));
  }

  function addExercise(exercise: ExerciseRow) {
    updateDraft((current) => ({
      ...current,
      exercises: [
        ...current.exercises,
        createExerciseDraft(exerciseRowToInfo(exercise), [createSetDraft({ completed: true })]),
      ],
    }));
    setPickerOpen(false);
  }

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

  const setErrors = (() => {
    if (!validation) return [] as SetFieldError[];
    if (validation.code === 'invalid_weight') {
      return [
        { setId: validation.setDraftId, field: 'weight' as const, message: t('training.invalidWeight') },
      ];
    }
    if (validation.code === 'invalid_reps') {
      return [
        { setId: validation.setDraftId, field: 'reps' as const, message: t('training.invalidReps') },
      ];
    }
    return [] as SetFieldError[];
  })();

  async function handleSave() {
    if (!draft || saving || savedSummary) return;

    const check = validateWorkoutDraft(draft);
    if (check.error) {
      setValidation(check.error);
      setSaveNotice(null);
      return;
    }

    const summary = summaryOfDraft(draft);
    const finalDraft = touchWorkoutDraft({
      ...draft,
      name: draft.name.trim() || t('training.defaultName'),
    });

    setValidation(null);
    setSaveNotice(null);
    setSaving(true);

    try {
      await writeWorkoutDraft(finalDraft);
      setStorageError(false);
    } catch {
      setStorageError(true);
    }

    const result = await pushWorkoutDraft(finalDraft);
    setSaving(false);

    if (result.error) {
      setSaveNotice(t('training.savedOffline'));
      return;
    }

    try {
      await removeWorkoutDraft(finalDraft.id);
    } catch {
      // The session is already on the server; a stale local draft is harmless.
    }

    if (saveTimer.current) clearTimeout(saveTimer.current);
    setSavedSummary(summary);
    setDraft(createWorkoutDraft({ localDate: today }));
    void refreshSessions();
  }

  function startAnother() {
    setSavedSummary(null);
    setSaveNotice(null);
    setValidation(null);
    setPresetNotice(null);
    setDraft(createWorkoutDraft({ localDate: today }));
  }

  function usePreset(preset: WorkoutPreset) {
    setDraft((current) => {
      if (!current) return current;
      const next = applyPresetToDraft(current, preset);
      queuePersist(next);
      return next;
    });
    setSavedSummary(null);
    setValidation(null);
    setSaveNotice(null);
    setPresetPickerOpen(false);
    showPresetNotice(t('training.presets.applied', { name: preset.name }));
  }

  function showPresetNotice(message: string, tone: 'success' | 'warning' = 'success') {
    setPresetNoticeTone(tone);
    setPresetNotice(message);
  }

  function openPresetCreate() {
    if (!draft || draft.exercises.length === 0) {
      showPresetNotice(t('training.presets.addFirst'), 'warning');
      return;
    }
    setPresetCreateOpen(true);
  }

  async function createPreset(name: string) {
    if (!draft) return;
    setPresetSaving(true);
    const preset = presetFromDraft(draft, name);
    const result = await presets.save(preset);
    setPresetSaving(false);

    if (result.error) {
      setPresetNotice(t('training.presets.error'));
      return;
    }
    setPresetCreateOpen(false);
    showPresetNotice(t('training.presets.saved', { name: preset.name }));
  }

  async function renamePreset(name: string) {
    if (!presetEditing) return;
    setPresetSaving(true);
    const result = await presets.rename(presetEditing.id, name);
    setPresetSaving(false);

    if (result.error) {
      setPresetNotice(t('training.presets.error'));
      return;
    }
    setPresetEditing(null);
    showPresetNotice(t('training.presets.renamed', { name }));
  }

  async function duplicatePreset(preset: WorkoutPreset) {
    const result = await presets.duplicate(preset);
    if (result.error) {
      setPresetNotice(t('training.presets.error'));
      return;
    }
    showPresetNotice(t('training.presets.duplicated', { name: preset.name }));
  }

  async function confirmPresetDelete() {
    if (!presetDelete) return;
    const name = presetDelete.name;
    const result = await presets.remove(presetDelete.id);
    setPresetDelete(null);
    if (result.error) {
      setPresetNotice(t('training.presets.error'));
      return;
    }
    showPresetNotice(t('training.presets.deleted', { name }));
  }

  async function confirmDelete() {
    if (!deleteTarget || deleting) return;

    setDeleting(true);
    setDeleteError(null);
    const result = await removeSession(deleteTarget);
    setDeleting(false);

    if (result.error) {
      setDeleteError(t('training.deleteError'));
      return;
    }
    setDeleteTarget(null);
  }

  async function handleSync(draftItem: WorkoutDraft) {
    setSyncingId(draftItem.id);
    const result = await syncDraft(draftItem);
    setSyncingId(null);
    if (!result.error) await refreshSessions();
  }

  async function handleSyncAll() {
    const result = await syncAll();
    if (result.synced > 0) await refreshSessions();
  }

  const otherDrafts = drafts.filter((item) => item.localDate !== today);
  const canCreatePreset = Boolean(draft && draft.exercises.length > 0 && !savedSummary);
  const dateLabel = formatDate(new Date(), locale, { day: 'numeric', month: 'long' });

  const sessionContent = (
    <>
      {isDesktop ? (
        <View style={styles.sessionHeader}>
          <View style={styles.sessionHeading}>
            <AppText style={styles.sessionTitle}>{t('training.sessionTitle')}</AppText>
          </View>
          <AppText style={styles.sessionDate}>{dateLabel}</AppText>
        </View>
      ) : null}

      <View style={styles.sessionBody}>
        {presetNotice ? <InlineNotice tone={presetNoticeTone} body={presetNotice} /> : null}
        {saveNotice ? <InlineNotice tone="warning" body={saveNotice} /> : null}
        {storageError ? <InlineNotice tone="warning" body={t('training.storageError')} /> : null}
        {validation ? <InlineNotice tone="danger" body={validationText(validation)} /> : null}

        {loadingDraft || !draft ? (
          <AppText variant="small" tone="muted">
            {t('common.loading')}
          </AppText>
        ) : savedSummary ? (
          <View style={styles.summary}>
            <View style={styles.summaryIcon}>
              <Icon name="check-circle" size={26} color={colors.primary} strokeWidth={2} />
            </View>
            <View style={styles.summaryText}>
              <AppText variant="h2">{t('training.savedTitle')}</AppText>
              <AppText variant="small">{t('training.savedBody')}</AppText>
            </View>
            <View style={styles.stats}>
              <View style={styles.stat}>
                <AppText style={styles.statValue}>
                  {formatNumber(savedSummary.exerciseCount, locale)}
                </AppText>
                <AppText style={styles.statLabel}>{t('training.exerciseCountShort')}</AppText>
              </View>
              <View style={styles.stat}>
                <AppText style={styles.statValue}>
                  {formatNumber(savedSummary.setCount, locale)}
                </AppText>
                <AppText style={styles.statLabel}>{t('training.sets')}</AppText>
              </View>
              <View style={styles.stat}>
                <AppText style={styles.statValue}>
                  {formatNumber(savedSummary.volumeKg, locale, { maximumFractionDigits: 1 })}
                </AppText>
                <AppText style={styles.statLabel}>{t('training.volumeKg')}</AppText>
              </View>
            </View>
            <Button
              label={t('training.logAnother')}
              onPress={startAnother}
              fullWidth
              icon={<Icon name="plus" size={16} color={colors.onPrimary} strokeWidth={2.4} />}
            />
          </View>
        ) : (
          <>
            {draft.exercises.length === 0 ? (
              <View style={styles.emptyBlock}>
                <Icon name="train" size={24} color={colors.textDim} strokeWidth={1.8} />
                <AppText variant="small" tone="muted" style={styles.emptyText}>
                  {t('training.emptyLog')}
                </AppText>
              </View>
            ) : (
              <View style={styles.blocks}>
                {draft.exercises.map((block) => (
                  <ExerciseBlockEditor
                    key={block.id}
                    block={block}
                    errors={setErrors}
                    onChangeSet={(setId, patch) => changeSet(block.id, setId, patch)}
                    onRemoveSet={(setId) => removeSet(block.id, setId)}
                    onAddSet={() => addSet(block.id)}
                    onRemoveExercise={() => removeExercise(block.id)}
                  />
                ))}
              </View>
            )}

            <Pressable
              onPress={() => setPickerOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={t('training.addExercise')}
              style={({ pressed }) => [styles.addExercise, pressed && styles.addExercisePressed]}
            >
              <Icon name="plus" size={17} color={colors.text} strokeWidth={2.2} />
              <AppText variant="smallStrong" style={styles.addExerciseLabel}>
                {t('training.addExercise')}
              </AppText>
            </Pressable>

            <View style={styles.quickRow}>
              <CardioSection />
              <WeightPanel weight={weight} compact />
            </View>

            <View style={styles.note}>
              <AppText style={styles.noteTitle}>{t('training.calcTitle')}</AppText>
              <AppText variant="small" style={styles.noteBody}>
                {t('training.calcBody')}
              </AppText>
            </View>

            <Button
              label={t('training.saveSession')}
              onPress={() => void handleSave()}
              loading={saving}
              disabled={saving}
              fullWidth
              icon={<Icon name="arrow-right" size={18} color={colors.onPrimary} strokeWidth={2.2} />}
            />
            <Button
              label={t('training.presets.saveAsPreset')}
              variant="secondary"
              onPress={() => setPresetCreateOpen(true)}
              disabled={!canCreatePreset}
              fullWidth
            />
          </>
        )}
      </View>
    </>
  );

  return (
    <>
      <Screen>
        <PageHeader
          eyebrow={t('training.logEyebrow')}
          title={isDesktop ? t('training.logTitleDesktop') : t('training.logTitle')}
          subtitle={
            isDesktop
              ? t('training.logSubtitleDesktop')
              : t('training.sessionToday', { date: dateLabel })
          }
          action={
            isDesktop && canCreatePreset ? (
              <Button
                label={t('training.presets.create')}
                onPress={openPresetCreate}
                icon={<Icon name="plus" size={16} color={colors.onPrimary} strokeWidth={2.4} />}
              />
            ) : undefined
          }
        />

        {!isDesktop ? (
          <PresetPanel
            count={presets.presets.length}
            onChoose={() => setPresetPickerOpen(true)}
            onCreate={openPresetCreate}
          />
        ) : null}

        <View style={[styles.columns, isDesktop && styles.columnsDesktop]}>
          {isDesktop ? (
            <View style={styles.library}>
              <PresetLibrary
                presets={presets.presets}
                loading={presets.loading}
                onCreate={openPresetCreate}
                onUse={usePreset}
                onEdit={(preset) => setPresetEditing(preset)}
                onDuplicate={(preset) => void duplicatePreset(preset)}
              />
            </View>
          ) : null}

          <View style={[styles.session, isDesktop ? styles.sessionDesktop : null]}>
            {sessionContent}
          </View>
        </View>

        {otherDrafts.length > 0 ? (
          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <AppText style={styles.sectionTitle}>{t('training.pendingTitle')}</AppText>
              <Button
                label={syncing ? t('training.syncing') : t('training.syncAll')}
                variant="ghost"
                size="sm"
                loading={syncing}
                disabled={syncing}
                onPress={() => void handleSyncAll()}
              />
            </View>
            <AppText variant="tiny">{t('training.pendingBody')}</AppText>
            {draftError ? <InlineNotice tone="warning" body={t('training.syncError')} /> : null}
            {otherDrafts.map((item) => (
              <WorkoutDraftCard
                key={item.id}
                draft={item}
                syncing={syncing || syncingId === item.id}
                onOpen={() => router.push(`/workout/${item.id}`)}
                onSync={() => void handleSync(item)}
                onDiscard={() => void discard(item.id)}
              />
            ))}
          </View>
        ) : null}

        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <AppText style={styles.sectionTitle}>{t('training.recent')}</AppText>
            {sessions.length > 0 ? (
              <AppText style={styles.sectionCount}>
                {t('training.sessionCount', { count: sessions.length })}
              </AppText>
            ) : null}
          </View>

          {sessionsError ? (
            <InlineNotice tone="danger" body={t('errors.generic')} />
          ) : sessionsLoading ? (
            <AppText variant="small" tone="muted">
              {t('common.loading')}
            </AppText>
          ) : sessions.length === 0 ? (
            <View style={styles.historyEmpty}>
              <AppText variant="small" tone="muted">
                {t('training.noSessionsBody')}
              </AppText>
            </View>
          ) : (
            <View style={styles.history}>
              {sessions.map((workout) => (
                <WorkoutSessionCard
                  key={workout.id}
                  workout={workout}
                  onOpen={() => router.push(`/workout/${workout.id}`)}
                  onDelete={() => {
                    setDeleteError(null);
                    setDeleteTarget(workout);
                  }}
                />
              ))}
            </View>
          )}
        </View>
      </Screen>

      {draft ? (
        <ExercisePickerDialog
          visible={pickerOpen}
          exercises={exercises}
          usedExerciseIds={draft.exercises.map((block) => block.exercise.id)}
          onSelect={addExercise}
          onClose={() => setPickerOpen(false)}
        />
      ) : null}

      <PresetPickerDialog
        visible={presetPickerOpen}
        presets={presets.presets}
        onUse={usePreset}
        onDelete={(preset) => {
          setPresetPickerOpen(false);
          setPresetDelete(preset);
        }}
        onClose={() => setPresetPickerOpen(false)}
      />

      <PresetNameDialog
        visible={presetCreateOpen}
        title={t('training.presets.createTitle')}
        subtitle={t('training.presets.createBody')}
        initialValue={draft?.name ?? ''}
        confirmLabel={t('common.save')}
        saving={presetSaving}
        onClose={() => setPresetCreateOpen(false)}
        onSubmit={(name) => void createPreset(name)}
      />

      <PresetNameDialog
        visible={Boolean(presetEditing)}
        title={t('training.presets.renameTitle')}
        subtitle={t('training.presets.renameBody')}
        initialValue={presetEditing?.name ?? ''}
        confirmLabel={t('training.presets.renameConfirm')}
        saving={presetSaving}
        onClose={() => setPresetEditing(null)}
        onSubmit={(name) => void renamePreset(name)}
        onDelete={() => {
          if (!presetEditing) return;
          setPresetDelete(presetEditing);
          setPresetEditing(null);
        }}
      />

      <Dialog
        visible={Boolean(presetDelete)}
        title={t('training.presets.deleteTitle')}
        subtitle={t('training.presets.deleteBody', { name: presetDelete?.name ?? '' })}
        onClose={() => setPresetDelete(null)}
        footer={
          <>
            <Button
              label={t('common.cancel')}
              variant="ghost"
              onPress={() => setPresetDelete(null)}
            />
            <Button
              label={t('training.presets.delete')}
              variant="danger"
              onPress={() => void confirmPresetDelete()}
            />
          </>
        }
      />

      <Dialog
        visible={Boolean(deleteTarget)}
        title={t('training.deleteTitle')}
        subtitle={t('training.deleteBody', {
          name: deleteTarget?.name ?? t('training.defaultName'),
        })}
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
              label={deleting ? t('training.deleting') : t('training.deleteSession')}
              variant="danger"
              onPress={() => void confirmDelete()}
              loading={deleting}
              disabled={deleting}
            />
          </>
        }
      >
        {deleteError ? <InlineNotice tone="danger" body={deleteError} /> : null}
        <AppText variant="tiny">{t('training.deleteEventHint')}</AppText>
      </Dialog>
    </>
  );
}

const styles = StyleSheet.create({
  columns: {
    gap: spacing.lg,
  },
  columnsDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  library: {
    flex: 1,
    minWidth: 0,
  },
  session: {
    minWidth: 0,
  },
  sessionDesktop: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    backgroundColor: colors.surface,
    padding: spacing.md,
    gap: spacing.md,
  },
  sessionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.xxs,
  },
  sessionHeading: {
    flex: 1,
    minWidth: 0,
  },
  sessionTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.2,
    color: colors.text,
  },
  sessionDate: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    lineHeight: 16,
    color: colors.primary,
  },
  sessionBody: {
    gap: spacing.md,
  },
  blocks: {
    gap: spacing.sm,
  },
  emptyBlock: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.md,
    borderRadius: 20,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
  },
  emptyText: {
    textAlign: 'center',
  },
  addExercise: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  addExercisePressed: {
    backgroundColor: colors.surfaceRaised,
  },
  addExerciseLabel: {
    fontSize: 15,
  },
  quickRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: spacing.xs,
  },
  note: {
    gap: 3,
    padding: 14,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  noteTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: colors.textMuted,
  },
  noteBody: {
    color: colors.textMuted,
  },
  summary: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  summaryIcon: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: colors.limeSurface,
  },
  summaryText: {
    alignItems: 'center',
    gap: 4,
  },
  stats: {
    flexDirection: 'row',
    gap: spacing.xs,
    alignSelf: 'stretch',
  },
  stat: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: 10,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceRaised,
  },
  statValue: {
    fontFamily: fonts.bodyBold,
    fontSize: 18,
    lineHeight: 22,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    fontFamily: fonts.bodyMedium,
    fontSize: 10,
    lineHeight: 14,
    color: colors.textMuted,
    textAlign: 'center',
  },
  section: {
    gap: spacing.sm,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  sectionTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.2,
    color: colors.text,
  },
  sectionCount: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    lineHeight: 16,
    color: colors.textMuted,
  },
  history: {
    gap: spacing.xs,
  },
  historyEmpty: {
    padding: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
  },
});
