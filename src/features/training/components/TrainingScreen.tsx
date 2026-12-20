import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { createPost, isContentBlocked } from '@/features/feed/lib/feedApi';
import { useAuth } from '@/shared/auth/AuthProvider';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { toLocalDateString } from '@/shared/i18n/format';
import { removePostPhoto, uploadPreparedPostPhoto } from '@/shared/lib/image';
import { supabase } from '@/shared/supabase/client';
import { colors, fonts, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Dialog } from '@/shared/ui/Dialog';
import { Icon } from '@/shared/ui/Icon';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { PageHeader } from '@/shared/ui/PageHeader';
import { Screen, useResponsive } from '@/shared/ui/Screen';
import { useBodyWeight } from '../hooks/useBodyWeight';
import { useExercises } from '../hooks/useExercises';
import { useWorkoutDrafts } from '../hooks/useWorkoutDrafts';
import { useWorkoutPresets } from '../hooks/useWorkoutPresets';
import { exerciseRowToInfo } from '../lib/exercise';
import {
  extendRestState,
  previousSetForSet,
  sessionStartedAt,
  startRestState,
  subtractRestState,
  type RestState,
} from '../lib/player';
import {
  createExerciseDraft,
  createSetDraft,
  createWorkoutDraft,
  touchWorkoutDraft,
  validateWorkoutDraft,
  type WorkoutValidationError,
} from '../lib/workoutDraft';
import { applyPresetToDraft, presetFromDraft } from '../lib/workoutPresets';
import { saveWorkoutWithSummary } from '../lib/workoutSave';
import { listWorkoutDrafts, removeWorkoutDraft, writeWorkoutDraft } from '../lib/workoutStorage';
import type { ExerciseRow, WorkoutDraft, WorkoutPreset, WorkoutSetDraft } from '../types';
import { ActiveWorkoutView } from './ActiveWorkoutView';
import { CardioSection } from './CardioSection';
import { ExercisePickerDialog } from './ExercisePickerDialog';
import { RoutineView } from './RoutineView';
import { SavePresetPromptDialog } from './SavePresetPromptDialog';
import { ShareWorkoutPromptDialog, type WorkoutShareInput } from './ShareWorkoutPromptDialog';
import { WeightPanel } from './WeightPanel';
import { WorkoutDraftCard } from './WorkoutDraftCard';
import { WorkoutStickyDock } from './WorkoutStickyDock';

type Tab = 'workout' | 'routine';

function sameStringList(
  left: string[] | null | undefined,
  right: string[] | null | undefined,
): boolean {
  const a = left ?? [];
  const b = right ?? [];
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

export function TrainingScreen() {
  const { t } = useI18n();
  const { session, profile } = useAuth();
  const router = useRouter();
  const { isDesktop } = useResponsive();
  const timezone = profile?.timezone ?? 'UTC';
  const userId = session?.user.id ?? null;
  const today = toLocalDateString(new Date(), timezone);

  const weight = useBodyWeight();
  const { exercises } = useExercises();
  const presets = useWorkoutPresets();
  const {
    drafts,
    syncing,
    error: draftError,
    refresh: refreshDrafts,
    syncDraft,
    syncAll,
    discard,
  } = useWorkoutDrafts();

  const [tab, setTab] = useState<Tab>('workout');
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);
  /** Preset asal sesi aktif; sesi dari rutinitas tidak perlu ditawari simpan rutinitas lagi. */
  const [sessionPresetId, setSessionPresetId] = useState<string | null>(null);

  const [draft, setDraft] = useState<WorkoutDraft | null>(null);
  const [rest, setRest] = useState<RestState | null>(null);
  const [showStickyTimers, setShowStickyTimers] = useState(false);
  const [loadingDraft, setLoadingDraft] = useState(true);
  const [validation, setValidation] = useState<WorkoutValidationError | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [storageError, setStorageError] = useState(false);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [syncError, setSyncError] = useState(false);

  const [finishDraft, setFinishDraft] = useState<WorkoutDraft | null>(null);
  const [finishStage, setFinishStage] = useState<'routine' | 'share' | null>(null);
  const [finishInitialName, setFinishInitialName] = useState('');
  const [finishSaving, setFinishSaving] = useState(false);
  const [finishError, setFinishError] = useState<string | null>(null);
  const [finishShareSaving, setFinishShareSaving] = useState(false);
  const [finishShareError, setFinishShareError] = useState<string | null>(null);

  const initialized = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestDraft = useRef<WorkoutDraft | null>(null);
  const scrollYRef = useRef(0);
  const stickyMetricsRef = useRef({ tabContentY: 0, timerHeaderHeight: 0 });
  const stickyVisibleRef = useRef(false);

  useEffect(() => {
    latestDraft.current = draft;
  }, [draft]);

  useEffect(() => {
    setRest(null);
  }, [draft?.id]);

  const applyStickyForScroll = useCallback((offsetY: number) => {
    scrollYRef.current = offsetY;
    const { tabContentY, timerHeaderHeight } = stickyMetricsRef.current;
    // Muncul begitu header timer mulai keluar ke atas layar supaya timer latihan
    // dan rest timer tidak pernah hilang dari pandangan saat scroll.
    const next = timerHeaderHeight > 0 && offsetY > tabContentY - 4;
    if (next !== stickyVisibleRef.current) {
      stickyVisibleRef.current = next;
      setShowStickyTimers(next);
    }
  }, []);

  const handleTimerHeaderLayout = useCallback(
    (height: number) => {
      stickyMetricsRef.current.timerHeaderHeight = height;
      applyStickyForScroll(scrollYRef.current);
    },
    [applyStickyForScroll],
  );

  const handleTabContentLayout = useCallback(
    (event: LayoutChangeEvent) => {
      stickyMetricsRef.current.tabContentY = event.nativeEvent.layout.y;
      applyStickyForScroll(scrollYRef.current);
    },
    [applyStickyForScroll],
  );

  const handleRestStart = useCallback(() => {
    setRest(startRestState());
  }, []);

  const handleRestExtend = useCallback(() => {
    setRest((current) => (current ? extendRestState(current) : current));
  }, []);

  const handleRestSubtract = useCallback(() => {
    setRest((current) => (current ? subtractRestState(current) : current));
  }, []);

  const handleRestClear = useCallback(() => {
    setRest(null);
  }, []);

  const clearPersistTimer = useCallback(() => {
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
  }, []);

  const queuePersist = useCallback(
    (next: WorkoutDraft) => {
      clearPersistTimer();
      saveTimer.current = setTimeout(() => {
        saveTimer.current = null;
        void writeWorkoutDraft(next)
          .then(() => setStorageError(false))
          .catch(() => setStorageError(true));
      }, 400);
    },
    [clearPersistTimer],
  );

  useEffect(
    () => () => {
      if (saveTimer.current) {
        clearTimeout(saveTimer.current);
        const pending = latestDraft.current;
        if (pending?.startedAt) {
          void writeWorkoutDraft(pending).catch(() => undefined);
        }
      }
    },
    [],
  );

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    void (async () => {
      try {
        const stored = await listWorkoutDrafts();
        const active = stored
          .filter((item) => Boolean(item.startedAt))
          .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))[0];
        if (active) {
          const now = new Date();
          const restored = touchWorkoutDraft(
            { ...active, startedAt: sessionStartedAt(active, now) },
            now,
          );
          setDraft(restored);
        } else {
          setDraft(null);
        }
        setStorageError(false);
      } catch {
        setStorageError(true);
        setDraft(null);
      } finally {
        setLoadingDraft(false);
      }
    })();
  }, []);

  // Draft/preset lama bisa belum membawa deskripsi, otot, dan alat. Segarkan dari katalog
  // begitu katalog selesai dimuat supaya kartu exercise tetap lengkap.
  useEffect(() => {
    if (!draft || exercises.length === 0) return;
    const rowById = new Map(exercises.map((row) => [row.id, exerciseRowToInfo(row)]));
    let changed = false;
    const blocks = draft.exercises.map((block) => {
      const fresh = rowById.get(block.exercise.id);
      if (!fresh) return block;
      const current = block.exercise;
      const same =
        fresh.slug === current.slug &&
        fresh.nameEn === current.nameEn &&
        fresh.nameId === current.nameId &&
        fresh.liftKey === current.liftKey &&
        (fresh.gifUrl ?? null) === (current.gifUrl ?? null) &&
        (fresh.descriptionEn ?? null) === (current.descriptionEn ?? null) &&
        (fresh.descriptionId ?? null) === (current.descriptionId ?? null) &&
        sameStringList(fresh.targetMuscles, current.targetMuscles) &&
        sameStringList(fresh.equipments, current.equipments);
      if (same) return block;
      changed = true;
      return { ...block, exercise: fresh };
    });
    if (!changed) return;
    setDraft((current) =>
      current && current.id === draft.id ? { ...current, exercises: blocks } : current,
    );
  }, [draft, exercises]);

  function changeTab(next: Tab) {
    setTab(next);
    setPickerOpen(false);
  }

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

  function copyPreviousSet(exerciseDraftId: string, setId: string) {
    updateDraft((current) => {
      const previous = previousSetForSet(current, exerciseDraftId, setId);
      if (!previous) return current;

      const patch: Partial<WorkoutSetDraft> = {};
      if (previous.weightKg.trim() !== '') patch.weightKg = previous.weightKg;
      if (previous.reps.trim() !== '') patch.reps = previous.reps;
      if (Object.keys(patch).length === 0) return current;

      return {
        ...current,
        exercises: current.exercises.map((block) =>
          block.id === exerciseDraftId
            ? {
                ...block,
                sets: block.sets.map((set) => (set.id === setId ? { ...set, ...patch } : set)),
              }
            : block,
        ),
      };
    });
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

  function addExercises(selected: ExerciseRow[]) {
    if (selected.length === 0) return;
    updateDraft((current) => ({
      ...current,
      exercises: [
        ...current.exercises,
        ...selected.map((exercise) =>
          createExerciseDraft(exerciseRowToInfo(exercise), [createSetDraft()]),
        ),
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
    if (!validation) return [];
    if (validation.code === 'invalid_weight') {
      return [
        {
          setId: validation.setDraftId,
          field: 'weight' as const,
          message: t('training.invalidWeight'),
        },
      ];
    }
    if (validation.code === 'invalid_reps') {
      return [
        {
          setId: validation.setDraftId,
          field: 'reps' as const,
          message: t('training.invalidReps'),
        },
      ];
    }
    return [];
  })();

  function startEmptyWorkout() {
    const now = new Date();
    const fresh = touchWorkoutDraft(
      {
        ...createWorkoutDraft({ localDate: today, now }),
        startedAt: now.toISOString(),
      },
      now,
    );
    clearPersistTimer();
    setDraft(fresh);
    setRest(null);
    setSessionPresetId(null);
    setValidation(null);
    setSaveNotice(null);
    setCancelOpen(false);
    setPickerOpen(false);
    setTab('workout');
    void writeWorkoutDraft(fresh)
      .then(() => {
        setStorageError(false);
        return refreshDrafts();
      })
      .catch(() => setStorageError(true));
  }

  function startFromPreset(preset: WorkoutPreset) {
    if (draft) {
      setTab('workout');
      setSaveNotice(t('training.active.finishFirst'));
      return;
    }

    const now = new Date();
    const hydrated: WorkoutPreset = {
      ...preset,
      exercises: preset.exercises.map((item) => {
        const row = exercises.find((exercise) => exercise.id === item.exercise.id);
        return {
          ...item,
          exercise: row ? exerciseRowToInfo(row) : item.exercise,
        };
      }),
    };
    const base = createWorkoutDraft({ localDate: today, now });
    const applied = applyPresetToDraft(base, hydrated, now);
    const started = touchWorkoutDraft(
      {
        ...applied,
        startedAt: now.toISOString(),
        performedAt: now.toISOString(),
        localDate: today,
      },
      now,
    );

    clearPersistTimer();
    setDraft(started);
    setRest(null);
    setSessionPresetId(preset.id);
    setSelectedPresetId(preset.id);
    setTab('workout');
    setValidation(null);
    setSaveNotice(null);
    setPickerOpen(false);
    void writeWorkoutDraft(started)
      .then(() => {
        setStorageError(false);
        return refreshDrafts();
      })
      .catch(() => setStorageError(true));
  }

  function continueDraft(item: WorkoutDraft) {
    if (draft) {
      setTab('workout');
      setSaveNotice(t('training.active.finishFirst'));
      return;
    }

    const now = new Date();
    const resumed = touchWorkoutDraft(
      {
        ...item,
        startedAt: sessionStartedAt(item, now),
      },
      now,
    );

    clearPersistTimer();
    setDraft(resumed);
    setRest(null);
    setSessionPresetId(null);
    setTab('workout');
    setValidation(null);
    setSaveNotice(null);
    setPickerOpen(false);
    void writeWorkoutDraft(resumed)
      .then(() => {
        setStorageError(false);
        return refreshDrafts();
      })
      .catch(() => setStorageError(true));
  }

  async function handleFinish() {
    if (!draft || saving) return;
    const fromPreset = sessionPresetId !== null;

    const check = validateWorkoutDraft(draft);
    if (check.error) {
      setValidation(check.error);
      setSaveNotice(null);
      return;
    }

    const originalName = draft.name.trim();
    const finalDraft = touchWorkoutDraft({
      ...draft,
      name: originalName || t('training.defaultName'),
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

    const result = await saveWorkoutWithSummary(finalDraft);
    setSaving(false);

    if (result.error) {
      setSaveNotice(t('training.savedOffline'));
      return;
    }

    clearPersistTimer();
    try {
      await removeWorkoutDraft(finalDraft.id);
    } catch {
      // The session is already on the server; a stale local draft is harmless.
    }

    setDraft(null);
    setRest(null);
    setSessionPresetId(null);
    setPickerOpen(false);
    setCancelOpen(false);
    setFinishInitialName(originalName);
    setFinishError(null);
    setFinishShareError(null);
    setFinishShareSaving(false);
    setFinishDraft(finalDraft);
    setFinishStage(fromPreset ? 'share' : 'routine');
    void refreshDrafts();
  }

  function finishNextToShare() {
    if (finishSaving) return;
    setFinishError(null);
    setFinishShareError(null);
    setFinishStage('share');
  }

  function closeFinishFlow() {
    const id = finishDraft?.id;
    setFinishDraft(null);
    setFinishStage(null);
    setFinishError(null);
    setFinishShareError(null);
    setFinishShareSaving(false);
    if (id) router.replace(`/workout-summary/${id}`);
  }

  async function shareFinishedWorkout(input: WorkoutShareInput) {
    if (!finishDraft || finishShareSaving) return;
    if (!supabase || !userId) {
      setFinishShareError(t('training.finishShare.error'));
      return;
    }

    setFinishShareSaving(true);
    setFinishShareError(null);

    let photoPath: string | null = null;
    if (input.photo) {
      try {
        photoPath = await uploadPreparedPostPhoto(supabase, userId, input.photo);
      } catch {
        setFinishShareSaving(false);
        setFinishShareError(t('social.feed.composer.photoUploadError'));
        return;
      }
    }

    const result = await createPost({
      caption: input.caption,
      visibility: input.visibility,
      photoPath,
      workoutSessionId: finishDraft.id,
    });

    if (result.error) {
      if (photoPath) {
        await removePostPhoto(supabase, photoPath).catch(() => undefined);
      }
      setFinishShareSaving(false);
      setFinishShareError(
        isContentBlocked(result.error)
          ? t('social.feed.contentBlocked')
          : t('training.finishShare.error'),
      );
      return;
    }

    setFinishShareSaving(false);
    closeFinishFlow();
  }

  async function saveFinishedAsPreset(name: string) {
    if (!finishDraft || finishSaving) return;
    setFinishSaving(true);
    setFinishError(null);
    const preset = presetFromDraft(finishDraft, name);
    const result = await presets.save(preset);
    setFinishSaving(false);

    if (result.error) {
      setFinishError(t('training.routine.error'));
      return;
    }

    setFinishError(null);
    setFinishShareError(null);
    setSelectedPresetId(preset.id);
    setFinishStage('share');
  }

  async function confirmCancel() {
    if (!draft || cancelling) return;
    setCancelling(true);
    clearPersistTimer();
    try {
      await removeWorkoutDraft(draft.id);
      setStorageError(false);
    } catch {
      setStorageError(true);
      setCancelling(false);
      setCancelOpen(false);
      return;
    }
    setDraft(null);
    setRest(null);
    setSessionPresetId(null);
    setCancelling(false);
    setCancelOpen(false);
    setValidation(null);
    setSaveNotice(null);
    setPickerOpen(false);
    void refreshDrafts();
  }

  async function handleSync(item: WorkoutDraft) {
    setSyncingId(item.id);
    setSyncError(false);
    const result = await syncDraft(item);
    setSyncingId(null);
    if (result.error) setSyncError(true);
  }

  async function handleSyncAll() {
    setSyncError(false);
    await syncAll();
  }

  const activeNotice = validation
    ? { tone: 'danger' as const, body: validationText(validation) }
    : saveNotice
      ? { tone: 'warning' as const, body: saveNotice }
      : storageError
        ? { tone: 'warning' as const, body: t('training.storageError') }
        : null;

  const pendingDrafts = drafts.filter((item) => item.id !== draft?.id);
  const pendingCount = pendingDrafts.length;

  const stickyDock =
    tab === 'workout' && draft && !loadingDraft ? (
      <WorkoutStickyDock
        visible={showStickyTimers}
        startedAt={draft.startedAt}
        rest={rest}
        onRestAdd={handleRestExtend}
        onRestSubtract={handleRestSubtract}
        onRestSkip={handleRestClear}
        onRestExpire={handleRestClear}
      />
    ) : null;

  const workoutTab = (
    <View style={styles.tabContent} onLayout={handleTabContentLayout}>
      {loadingDraft ? (
        <Card>
          <AppText variant="small" tone="muted">
            {t('common.loading')}
          </AppText>
        </Card>
      ) : draft ? (
        <ActiveWorkoutView
          draft={draft}
          setErrors={setErrors}
          notice={activeNotice}
          saving={saving}
          rest={rest}
          onRestStart={handleRestStart}
          onRestExtend={handleRestExtend}
          onRestSubtract={handleRestSubtract}
          onRestSkip={handleRestClear}
          onRestExpire={handleRestClear}
          onTimerHeaderLayout={handleTimerHeaderLayout}
          onChangeSet={changeSet}
          onCopyPreviousSet={copyPreviousSet}
          onRemoveSet={removeSet}
          onAddSet={addSet}
          onRemoveExercise={removeExercise}
          onAddExercise={() => setPickerOpen(true)}
          onFinish={() => void handleFinish()}
          onCancel={() => setCancelOpen(true)}
        />
      ) : (
        <Card tone="accent" style={[styles.hero, isDesktop && styles.heroDesktop]}>
          <View style={styles.heroIcon}>
            <Icon name="train" size={26} color={colors.primary} strokeWidth={2} />
          </View>
          <View style={styles.heroText}>
            <AppText variant="eyebrow" tone="primary">
              {t('training.start.eyebrow')}
            </AppText>
            <AppText variant="h2">{t('training.start.title')}</AppText>
            <AppText variant="small" tone="muted" style={styles.heroBody}>
              {t('training.start.body')}
            </AppText>
          </View>
          <View style={[styles.heroActions, isDesktop && styles.heroActionsDesktop]}>
            <Button
              label={t('training.start.action')}
              onPress={startEmptyWorkout}
              testID="start-empty-workout"
              icon={<Icon name="play" size={17} color={colors.onPrimary} strokeWidth={2.2} />}
            />
            <Button
              label={t('training.start.viewRoutines')}
              variant="secondary"
              onPress={() => changeTab('routine')}
              testID="view-routines"
              icon={<Icon name="routines" size={16} color={colors.text} strokeWidth={2} />}
            />
          </View>
        </Card>
      )}

      {!loadingDraft && pendingCount > 0 ? (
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
          <AppText variant="tiny" tone="muted">
            {t('training.pendingBody')}
          </AppText>
          {draftError || syncError ? (
            <InlineNotice tone="warning" body={t('training.syncError')} />
          ) : null}
          {pendingDrafts.map((item) => (
            <WorkoutDraftCard
              key={item.id}
              draft={item}
              syncing={syncing || syncingId === item.id}
              onOpen={() => continueDraft(item)}
              onSync={() => void handleSync(item)}
              onDiscard={() => void discard(item.id)}
            />
          ))}
        </View>
      ) : null}

      {!loadingDraft ? (
        <View style={styles.section}>
          <AppText style={styles.sectionTitle}>{t('training.start.quickTitle')}</AppText>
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
        </View>
      ) : null}
    </View>
  );

  return (
    <>
      <Screen onScroll={applyStickyForScroll} overlay={stickyDock}>
        <PageHeader
          eyebrow={t('training.eyebrow')}
          title={t('training.title')}
          subtitle={t('training.description')}
        />

        <View style={styles.tabs}>
          {(['workout', 'routine'] as const).map((item) => {
            const active = tab === item;
            return (
              <Pressable
                key={item}
                onPress={() => changeTab(item)}
                accessibilityRole="button"
                accessibilityLabel={t(`training.tabs.${item}`)}
                accessibilityState={{ selected: active }}
                testID={`training-tab-${item}`}
                style={({ pressed }) => [
                  styles.tab,
                  active && styles.tabActive,
                  pressed && !active && styles.tabPressed,
                ]}
              >
                <Icon
                  name={item === 'workout' ? 'train' : 'routines'}
                  size={17}
                  color={active ? colors.primary : colors.textMuted}
                  strokeWidth={2.1}
                />
                <AppText variant="smallStrong" tone={active ? 'primary' : 'muted'}>
                  {t(`training.tabs.${item}`)}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        {tab === 'routine' ? (
          <View style={styles.tabContent}>
            {presets.error ? (
              <InlineNotice tone="warning" body={t('training.routine.error')} />
            ) : null}
            <RoutineView
              presets={presets.presets}
              loading={presets.loading}
              exercises={exercises}
              selectedPresetId={selectedPresetId}
              onSelectPreset={setSelectedPresetId}
              onSave={presets.save}
              onRemove={presets.remove}
              onDuplicate={presets.duplicate}
              onStart={startFromPreset}
            />
          </View>
        ) : (
          workoutTab
        )}
      </Screen>

      {draft ? (
        <ExercisePickerDialog
          visible={pickerOpen && tab === 'workout'}
          exercises={exercises}
          usedExerciseIds={draft.exercises.map((block) => block.exercise.id)}
          onSelect={addExercises}
          onClose={() => setPickerOpen(false)}
        />
      ) : null}

      <Dialog
        visible={cancelOpen}
        title={t('training.active.cancelTitle')}
        subtitle={t('training.active.cancelBody')}
        onClose={() => {
          if (!cancelling) setCancelOpen(false);
        }}
        dismissible={!cancelling}
        footer={
          <>
            <Button
              label={t('training.active.keepGoing')}
              variant="ghost"
              onPress={() => setCancelOpen(false)}
              disabled={cancelling}
            />
            <Button
              label={t('training.active.cancel')}
              variant="danger"
              onPress={() => void confirmCancel()}
              loading={cancelling}
              disabled={cancelling}
            />
          </>
        }
      />

      <SavePresetPromptDialog
        visible={Boolean(finishDraft) && finishStage === 'routine'}
        initialName={finishInitialName}
        saving={finishSaving}
        serverError={finishError}
        onSkip={finishNextToShare}
        onSubmit={(name) => void saveFinishedAsPreset(name)}
      />

      <ShareWorkoutPromptDialog
        visible={Boolean(finishDraft) && finishStage === 'share'}
        saving={finishShareSaving}
        serverError={finishShareError}
        onSkip={() => {
          if (!finishShareSaving) closeFinishFlow();
        }}
        onShare={(input) => void shareFinishedWorkout(input)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  tabs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    padding: 4,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
  },
  tab: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: spacing.md,
    borderRadius: 12,
  },
  tabActive: {
    backgroundColor: colors.limeSurface,
    borderWidth: 1,
    borderColor: 'rgba(216, 251, 103, 0.28)',
  },
  tabPressed: {
    backgroundColor: colors.surfaceRaised,
  },
  tabContent: {
    gap: spacing.lg,
  },
  hero: {
    gap: spacing.sm + 2,
  },
  heroDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  heroIcon: {
    width: 54,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(216, 251, 103, 0.24)',
    backgroundColor: colors.bgDeep,
  },
  heroText: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  heroBody: {
    maxWidth: 600,
  },
  heroActions: {
    gap: spacing.xs,
  },
  heroActionsDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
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
});
