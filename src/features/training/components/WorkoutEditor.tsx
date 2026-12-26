import { useRouter } from 'expo-router';
import { Icon } from '@/shared/ui/Icon';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAuth } from '@/shared/auth/AuthProvider';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatDate, formatWeight, toLocalDateString } from '@/shared/i18n/format';
import { colors, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Dialog } from '@/shared/ui/Dialog';
import { EmptyState } from '@/shared/ui/EmptyState';
import { InfoRow } from '@/shared/ui/InfoRow';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { LoadingScreen } from '@/shared/ui/LoadingScreen';
import { PageHeader } from '@/shared/ui/PageHeader';
import { Screen, useResponsive } from '@/shared/ui/Screen';
import { SectionHeader } from '@/shared/ui/SectionHeader';
import { TextField } from '@/shared/ui/TextField';
import { useExercises } from '../hooks/useExercises';
import { deleteWorkout, getWorkout, isSessionNotFound } from '../lib/workoutApi';
import { saveWorkoutWithSummary } from '../lib/workoutSave';
import { postWorkoutRoute } from '../lib/workoutSummary';
import { exerciseRowToInfo } from '../lib/exercise';
import { readWorkoutDraft, removeWorkoutDraft, writeWorkoutDraft } from '../lib/workoutStorage';
import {
  createExerciseDraft,
  createSetDraft,
  createWorkoutDraft,
  draftFromSavedWorkout,
  moveExerciseDraft,
  summaryOfDraft,
  touchWorkoutDraft,
  validateWorkoutDraft,
  type WorkoutValidationError,
} from '../lib/workoutDraft';
import { ExerciseBlockEditor, type SetFieldError } from './ExerciseBlockEditor';
import { ExercisePickerDialog } from './ExercisePickerDialog';
import type { ExerciseRow, WorkoutDraft, WorkoutSetDraft } from '../types';

export function WorkoutEditor({ sessionId }: { sessionId: string }) {
  const { t, locale } = useI18n();
  const { profile } = useAuth();
  const router = useRouter();
  const { isDesktop } = useResponsive();
  const timezone = profile?.timezone ?? 'UTC';
  const { exercises, loading: exercisesLoading } = useExercises();

  const [draft, setDraft] = useState<WorkoutDraft | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [restored, setRestored] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<{
    tone: 'warning' | 'danger';
    body: string;
  } | null>(null);
  const [validation, setValidation] = useState<WorkoutValidationError | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const initialized = useRef(false);
  const finished = useRef(false);
  const dirtyRef = useRef(false);
  const latestDraft = useRef<WorkoutDraft | null>(null);

  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

  useEffect(() => {
    latestDraft.current = draft;
  }, [draft]);

  useEffect(
    () => () => {
      if (!dirtyRef.current || finished.current) return;
      const pending = latestDraft.current;
      if (pending) void writeWorkoutDraft(pending).catch(() => undefined);
    },
    [],
  );

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    void (async () => {
      if (sessionId === 'new') {
        setDraft(createWorkoutDraft({ localDate: toLocalDateString(new Date(), timezone) }));
        setLoading(false);
        return;
      }

      try {
        const local = await readWorkoutDraft(sessionId);
        if (local) {
          setDraft(local);
          setRestored(true);
          setLoading(false);
          return;
        }
      } catch {
        setStorageError(true);
      }

      const result = await getWorkout(sessionId);
      if (result.error) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      if (!result.workout) {
        setNotFound(true);
        setLoading(false);
        return;
      }

      setDraft(draftFromSavedWorkout(result.workout));
      setLoading(false);
    })();
  }, [sessionId, timezone]);

  useEffect(() => {
    if (!draft || !dirty || finished.current) return;

    const timer = setTimeout(() => {
      if (finished.current) return;
      void writeWorkoutDraft(draft)
        .then(() => setStorageError(false))
        .catch(() => setStorageError(true));
    }, 400);

    return () => clearTimeout(timer);
  }, [draft, dirty]);

  const setErrors = useMemo<SetFieldError[]>(() => {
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
  }, [t, validation]);

  const summary = draft ? summaryOfDraft(draft) : null;

  function updateDraft(updater: (current: WorkoutDraft) => WorkoutDraft) {
    setDraft((current) => (current ? touchWorkoutDraft(updater(current)) : current));
    setDirty(true);
    setValidation(null);
    setSaveNotice(null);
  }

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/profile');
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
              completed: false,
              setType: last?.setType,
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

  function moveExercise(exerciseDraftId: string, direction: 'up' | 'down') {
    updateDraft((current) => ({
      ...current,
      exercises: moveExerciseDraft(current.exercises, exerciseDraftId, direction),
    }));
  }

  function addExercises(selected: ExerciseRow[]) {
    if (selected.length === 0) return;
    updateDraft((current) => ({
      ...current,
      exercises: [
        ...current.exercises,
        ...selected.map((exercise) => createExerciseDraft(exerciseRowToInfo(exercise))),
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

  async function handleSave() {
    if (!draft || saving) return;

    const check = validateWorkoutDraft(draft);
    if (check.error) {
      setValidation(check.error);
      setSaveNotice(null);
      return;
    }

    const finalDraft = touchWorkoutDraft({
      ...draft,
      name: draft.name.trim() || t('training.defaultName'),
    });

    setValidation(null);
    setSaveNotice(null);
    setSaving(true);
    setDraft(finalDraft);

    try {
      await writeWorkoutDraft(finalDraft);
      setStorageError(false);
    } catch {
      setStorageError(true);
    }

    const result = await saveWorkoutWithSummary(finalDraft, {
      origin: sessionId === 'new' ? 'fresh' : 'routine',
    });
    setSaving(false);

    if (result.error) {
      setSaveNotice({
        tone: result.error.message === 'not_configured' ? 'danger' : 'warning',
        body:
          result.error.message === 'not_configured'
            ? t('errors.notConfigured')
            : t('training.savedOffline'),
      });
      return;
    }

    finished.current = true;
    setDirty(false);
    try {
      await removeWorkoutDraft(finalDraft.id);
    } catch {
      // The session is already on the server; a stale draft would be harmless.
    }
    router.replace(postWorkoutRoute(result.summary, finalDraft.id));
  }

  async function handleDelete() {
    if (!draft || deleting) return;

    setDeleting(true);
    setDeleteError(null);
    const now = new Date();
    const result = await deleteWorkout(draft.id, {
      localDate: toLocalDateString(now, timezone),
      recordedAt: now.toISOString(),
    });

    if (result.error && !isSessionNotFound(result.error)) {
      setDeleting(false);
      setDeleteError(t('training.deleteError'));
      return;
    }

    finished.current = true;
    try {
      await removeWorkoutDraft(draft.id);
    } catch {
      // Nothing else to do; the screen is leaving.
    }
    setDeleting(false);
    setDeleteOpen(false);
    router.replace('/profile');
  }

  if (loading) {
    return <LoadingScreen message={t('training.loadingSession')} />;
  }

  if (notFound || !draft) {
    return (
      <Screen>
        <Button
          label={t('training.backToProfile')}
          variant="ghost"
          size="sm"
          icon={<Icon name="arrow-left" size={17} color={colors.textMuted} strokeWidth={2} />}
          onPress={goBack}
        />
        <EmptyState
          icon={<Icon name="train" size={30} color={colors.primary} strokeWidth={2} />}
          title={t('training.notFoundTitle')}
          body={t('training.notFoundBody')}
          actionLabel={t('training.backToProfile')}
          onAction={goBack}
        />
      </Screen>
    );
  }

  const performedLabel = formatDate(draft.performedAt, locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <>
      <Screen>
        <Button
          label={t('training.backToProfile')}
          variant="ghost"
          size="sm"
          icon={<Icon name="arrow-left" size={17} color={colors.textMuted} strokeWidth={2} />}
          onPress={goBack}
        />

        <PageHeader
          eyebrow={t('training.eyebrow')}
          title={sessionId === 'new' ? t('training.newSession') : t('training.editSessionTitle')}
          subtitle={performedLabel}
          action={
            <Button
              label={saving ? t('common.saving') : t('training.saveSession')}
              icon={<Icon name="save" size={16} color={colors.onPrimary} strokeWidth={2} />}
              loading={saving}
              disabled={saving}
              onPress={() => void handleSave()}
            />
          }
        />

        {restored ? <InlineNotice tone="info" body={t('training.draftRestored')} /> : null}
        {storageError ? <InlineNotice tone="warning" body={t('training.storageError')} /> : null}
        {saveNotice ? <InlineNotice tone={saveNotice.tone} body={saveNotice.body} /> : null}
        {validation ? <InlineNotice tone="danger" body={validationText(validation)} /> : null}

        <View style={[styles.columns, isDesktop && styles.columnsDesktop]}>
          <View style={styles.main}>
            <Card style={styles.detailCard}>
              <SectionHeader title={t('training.detailTitle')} />
              <TextField
                label={t('training.name')}
                value={draft.name}
                onChangeText={(name) => updateDraft((current) => ({ ...current, name }))}
                placeholder={t('training.namePlaceholder')}
                maxLength={80}
              />
              <TextField
                label={t('training.notes')}
                value={draft.notes}
                onChangeText={(notes) => updateDraft((current) => ({ ...current, notes }))}
                placeholder={t('training.notesPlaceholder')}
                maxLength={2000}
                multiline
                numberOfLines={3}
                hint={t('training.notesHint')}
              />
            </Card>

            <View style={styles.exerciseSection}>
              <SectionHeader
                title={t('training.exercisesTitle')}
                actionLabel={t('training.addExercise')}
                onAction={() => setPickerOpen(true)}
              />

              {draft.exercises.length === 0 ? (
                <Card tone="sunken" style={styles.emptyCard}>
                  <AppText variant="small" tone="muted">
                    {t('training.noExercises')}
                  </AppText>
                  <View style={styles.emptyAction}>
                    <Button
                      label={t('training.addExercise')}
                      variant="secondary"
                      size="sm"
                      icon={<Icon name="plus" size={16} color={colors.text} strokeWidth={2} />}
                      onPress={() => setPickerOpen(true)}
                      disabled={exercisesLoading}
                    />
                  </View>
                </Card>
              ) : (
                draft.exercises.map((block, blockIndex) => (
                  <ExerciseBlockEditor
                    key={block.id}
                    block={block}
                    errors={setErrors}
                    onChangeSet={(setId, patch) => changeSet(block.id, setId, patch)}
                    onRemoveSet={(setId) => removeSet(block.id, setId)}
                    onAddSet={() => addSet(block.id)}
                    onRemoveExercise={() => removeExercise(block.id)}
                    canMoveUp={blockIndex > 0}
                    canMoveDown={blockIndex < draft.exercises.length - 1}
                    onMoveExercise={(direction) => moveExercise(block.id, direction)}
                  />
                ))
              )}
            </View>
          </View>

          <View style={[styles.side, isDesktop && styles.sideDesktop]}>
            <Card style={styles.summaryCard}>
              <SectionHeader title={t('training.summaryTitle')} />
              <View>
                <InfoRow label={t('training.date')} value={performedLabel} />
                <InfoRow
                  label={t('training.exercisesTitle')}
                  value={String(summary?.exerciseCount ?? 0)}
                />
                <InfoRow
                  label={t('training.sets')}
                  value={`${summary?.completedCount ?? 0} / ${summary?.setCount ?? 0}`}
                />
                <InfoRow
                  label={t('training.volume')}
                  value={formatWeight(summary?.volumeKg ?? 0, locale)}
                  last
                />
              </View>
              <Button
                label={saving ? t('common.saving') : t('training.saveSession')}
                onPress={() => void handleSave()}
                loading={saving}
                disabled={saving}
                fullWidth
              />
              <Button
                label={t('training.deleteSession')}
                variant="ghost"
                size="sm"
                icon={<Icon name="trash" size={15} color={colors.textMuted} strokeWidth={2} />}
                onPress={() => {
                  setDeleteError(null);
                  setDeleteOpen(true);
                }}
                disabled={saving || deleting}
              />
            </Card>
          </View>
        </View>
      </Screen>

      <ExercisePickerDialog
        visible={pickerOpen}
        exercises={exercises}
        usedExerciseIds={draft.exercises.map((block) => block.exercise.id)}
        onSelect={addExercises}
        onClose={() => setPickerOpen(false)}
      />

      <Dialog
        visible={deleteOpen}
        title={t('training.deleteTitle')}
        subtitle={t('training.deleteBody', {
          name: draft.name.trim() || t('training.defaultName'),
        })}
        onClose={() => setDeleteOpen(false)}
        dismissible={!deleting}
        footer={
          <>
            <Button
              label={t('common.cancel')}
              variant="ghost"
              onPress={() => setDeleteOpen(false)}
              disabled={deleting}
            />
            <Button
              label={deleting ? t('training.deleting') : t('training.deleteSession')}
              variant="danger"
              onPress={() => void handleDelete()}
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
  columns: {
    gap: spacing.lg,
  },
  columnsDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  main: {
    flex: 1,
    gap: spacing.lg,
    minWidth: 0,
  },
  side: {
    width: '100%',
    gap: spacing.lg,
  },
  sideDesktop: {
    width: 340,
    flexShrink: 0,
  },
  detailCard: {
    gap: spacing.md,
  },
  exerciseSection: {
    gap: spacing.sm,
  },
  emptyCard: {
    gap: spacing.sm,
    alignItems: 'flex-start',
  },
  emptyAction: {
    marginTop: spacing.xs,
  },
  summaryCard: {
    gap: spacing.md,
  },
});
