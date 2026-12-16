import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type ScrollViewInstance,
} from 'react-native';

import { useAuth } from '@/shared/auth/AuthProvider';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatClock, toLocalDateString } from '@/shared/i18n/format';
import { colors, fonts, layout, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { EmptyState } from '@/shared/ui/EmptyState';
import { Icon } from '@/shared/ui/Icon';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { LoadingScreen } from '@/shared/ui/LoadingScreen';
import { ProgressBar } from '@/shared/ui/ProgressBar';
import { exerciseDisplayName } from '../lib/exercise';
import {
  adjustWeight,
  lastWeightOfExercise,
  playerProgress,
  previousWeightForSet,
  REP_PRESETS,
  sessionStartedAt,
  workoutElapsedSeconds,
} from '../lib/player';
import {
  createSetDraft,
  createWorkoutDraft,
  draftFromSavedWorkout,
  touchWorkoutDraft,
  validateWorkoutDraft,
  type WorkoutValidationError,
} from '../lib/workoutDraft';
import { applyPresetToDraft, listWorkoutPresets } from '../lib/workoutPresets';
import { getWorkout } from '../lib/workoutApi';
import { saveWorkoutWithSummary } from '../lib/workoutSave';
import { readWorkoutDraft, removeWorkoutDraft, writeWorkoutDraft } from '../lib/workoutStorage';
import type { WorkoutDraft, WorkoutExerciseDraft, WorkoutSetDraft } from '../types';
import { LogField } from './LogField';
import { RestTimer } from './RestTimer';

const REST_SECONDS = 90;
const REST_STEP_SECONDS = 15;

type RestState = {
  endsAt: number;
  total: number;
};

function currentMs(): number {
  return Date.now();
}

export function ExercisePlayerScreen({
  presetId,
  draftId,
}: {
  presetId: string | null;
  draftId: string | null;
}) {
  const { t, locale } = useI18n();
  const { session, profile } = useAuth();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [pagerWidth, setPagerWidth] = useState(width);
  const timezone = profile?.timezone ?? 'UTC';
  const userId = session?.user.id ?? null;

  const [draft, setDraft] = useState<WorkoutDraft | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [index, setIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeTone, setNoticeTone] = useState<'warning' | 'danger'>('danger');
  const [rest, setRest] = useState<RestState | null>(null);
  const [now, setNow] = useState(currentMs);

  const pagerRef = useRef<ScrollViewInstance>(null);

  /** Pastikan timer sesi berjalan sejak player dibuka, lalu simpan penandanya. */
  function startSessionClock(next: WorkoutDraft): WorkoutDraft {
    const startedAt = sessionStartedAt(next);
    if (next.startedAt === startedAt) return next;

    const started = touchWorkoutDraft({ ...next, startedAt });
    void writeWorkoutDraft(started).catch(() => {
      // Timer tetap jalan walau draft gagal disimpan.
    });
    return started;
  }

  useEffect(() => {
    let active = true;

    void (async () => {
      const today = toLocalDateString(new Date(), timezone);

      if (draftId) {
        try {
          const local = await readWorkoutDraft(draftId);
          if (local) {
            if (!active) return;
            setDraft(startSessionClock(local));
            setLoading(false);
            return;
          }
        } catch {
          // Fall through to the server copy.
        }

        const result = await getWorkout(draftId);
        if (!active) return;
        if (result.error || !result.workout) {
          setNotFound(true);
          setLoading(false);
          return;
        }

        setDraft(startSessionClock(draftFromSavedWorkout(result.workout)));
        setLoading(false);
        return;
      }

      if (presetId) {
        const presets = await listWorkoutPresets(userId);
        const preset = presets.find((item) => item.id === presetId);
        if (!active) return;

        if (!preset) {
          setNotFound(true);
          setLoading(false);
          return;
        }

        const base = createWorkoutDraft({ localDate: today });
        setDraft(
          startSessionClock({
            ...applyPresetToDraft(base, preset),
            name: preset.name,
          }),
        );
        setLoading(false);
        return;
      }

      if (!active) return;
      setNotFound(true);
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [draftId, presetId, timezone, userId]);

  const hasDraft = draft !== null;

  useEffect(() => {
    if (!hasDraft) return;

    const timer = setInterval(() => setNow(currentMs()), 1000);
    return () => clearInterval(timer);
  }, [hasDraft]);

  const restSeconds = rest ? Math.max(0, Math.ceil((rest.endsAt - now) / 1000)) : 0;
  const elapsedSeconds = draft ? workoutElapsedSeconds(draft.startedAt, new Date(now)) : 0;

  useEffect(() => {
    if (rest && restSeconds <= 0) setRest(null);
  }, [rest, restSeconds]);

  function startRest(): void {
    const startedAt = currentMs();
    setNow(startedAt);
    setRest({ endsAt: startedAt + REST_SECONDS * 1000, total: REST_SECONDS });
  }

  function extendRest(): void {
    setRest((current) =>
      current
        ? {
            endsAt: current.endsAt + REST_STEP_SECONDS * 1000,
            total: current.total + REST_STEP_SECONDS,
          }
        : current,
    );
  }

  function updateDraft(updater: (current: WorkoutDraft) => WorkoutDraft): void {
    setDraft((current) => (current ? touchWorkoutDraft(updater(current)) : current));
    setNotice(null);
  }

  function updateExercise(
    exerciseDraftId: string,
    updater: (block: WorkoutExerciseDraft) => WorkoutExerciseDraft,
  ): void {
    updateDraft((current) => ({
      ...current,
      exercises: current.exercises.map((block) =>
        block.id === exerciseDraftId ? updater(block) : block,
      ),
    }));
  }

  function changeSet(
    exerciseDraftId: string,
    setDraftId: string,
    patch: Partial<WorkoutSetDraft>,
  ): void {
    updateExercise(exerciseDraftId, (block) => ({
      ...block,
      sets: block.sets.map((set) => (set.id === setDraftId ? { ...set, ...patch } : set)),
    }));
  }

  function toggleSet(exerciseDraftId: string, setDraftId: string): void {
    const block = draft?.exercises.find((exercise) => exercise.id === exerciseDraftId);
    const target = block?.sets.find((set) => set.id === setDraftId);
    const willComplete = target ? !target.completed : false;

    updateExercise(exerciseDraftId, (current) => ({
      ...current,
      sets: current.sets.map((set) =>
        set.id === setDraftId ? { ...set, completed: !set.completed } : set,
      ),
    }));

    if (willComplete) startRest();
  }

  function addSet(block: WorkoutExerciseDraft): void {
    updateExercise(block.id, (current) => ({
      ...current,
      sets: [
        ...current.sets,
        createSetDraft({
          weightKg: draft ? lastWeightOfExercise(draft, current.id) : '',
        }),
      ],
    }));
  }

  function removeSet(exerciseDraftId: string, setDraftId: string): void {
    updateExercise(exerciseDraftId, (block) => ({
      ...block,
      sets: block.sets.filter((set) => set.id !== setDraftId),
    }));
  }

  function copyPrevious(exerciseDraftId: string, setDraftId: string): void {
    if (!draft) return;
    const previous = previousWeightForSet(draft, exerciseDraftId, setDraftId);
    if (previous === null) return;
    changeSet(exerciseDraftId, setDraftId, { weightKg: previous });
  }

  function goTo(next: number): void {
    if (!draft) return;
    const clamped = Math.max(0, Math.min(draft.exercises.length - 1, next));
    setIndex(clamped);
    pagerRef.current?.scrollTo({ x: clamped * pagerWidth, animated: true });
  }

  async function persistDraft(): Promise<void> {
    if (!draft) return;
    try {
      await writeWorkoutDraft(draft);
    } catch {
      // Leaving the player is still better than trapping the user.
    }
  }

  async function leave(): Promise<void> {
    await persistDraft();
    if (router.canGoBack()) router.back();
    else router.replace('/training');
  }

  function validationMessage(error: WorkoutValidationError): string {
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

  async function finish(): Promise<void> {
    if (!draft || saving) return;

    const check = validateWorkoutDraft(draft);
    if (check.error) {
      setNoticeTone('danger');
      setNotice(validationMessage(check.error));
      return;
    }

    const finalDraft = touchWorkoutDraft({
      ...draft,
      name: draft.name.trim() || t('training.defaultName'),
    });

    setNotice(null);
    setSaving(true);

    try {
      await writeWorkoutDraft(finalDraft);
    } catch {
      // The save below still works; the local copy is just a backup.
    }

    const result = await saveWorkoutWithSummary(finalDraft);
    setSaving(false);

    if (result.error) {
      setNoticeTone('warning');
      setNotice(
        result.error.message === 'not_configured'
          ? t('errors.notConfigured')
          : t('training.player.savedOffline'),
      );
      return;
    }

    try {
      await removeWorkoutDraft(finalDraft.id);
    } catch {
      // A stale draft is harmless once the session is on the server.
    }

    router.replace(`/workout-summary/${finalDraft.id}`);
  }

  if (loading) return <LoadingScreen message={t('training.player.loading')} />;

  if (notFound || !draft || draft.exercises.length === 0) {
    return (
      <EmptyState
        icon={<Icon name="alert-circle" size={26} color={colors.warning} strokeWidth={2} />}
        title={t('training.player.notFoundTitle')}
        body={t('training.player.notFoundBody')}
        actionLabel={t('training.backToTraining')}
        onAction={() => router.replace('/training')}
      />
    );
  }

  const progress = playerProgress(draft, index);
  const isLast = index >= draft.exercises.length - 1;

  return (
    <View style={styles.root}>
      <View style={[styles.header, styles.bar]}>
        <Pressable
          onPress={() => void leave()}
          accessibilityRole="button"
          accessibilityLabel={t('training.player.close')}
          style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
        >
          <Icon name="close" size={20} color={colors.text} strokeWidth={2.2} />
        </Pressable>

        <View style={styles.headerText}>
          <AppText variant="eyebrow" tone="primary">
            {t('training.player.eyebrow')}
          </AppText>
          <AppText variant="smallStrong" numberOfLines={1}>
            {draft.name || t('training.player.title')}
          </AppText>
        </View>

        <View style={styles.headerMeta}>
          <View style={styles.timerChip}>
            <Icon name="timer" size={12} color={colors.primary} strokeWidth={2.2} />
            <AppText style={styles.timerText} accessibilityLabel={t('training.player.duration')}>
              {formatClock(elapsedSeconds)}
            </AppText>
          </View>
          <AppText variant="tiny" tone="muted">
            {t('training.player.exerciseOf', {
              current: index + 1,
              total: draft.exercises.length,
            })}
          </AppText>
          <AppText variant="tiny" tone="dim">
            {t('training.player.setsDone', {
              done: progress.completedSets,
              total: progress.totalSets,
            })}
          </AppText>
        </View>
      </View>

      <View style={[styles.progressWrap, styles.bar]}>
        <ProgressBar value={progress.ratio} height={6} label={t('training.player.eyebrow')} />
      </View>

      {notice ? (
        <View style={[styles.noticeWrap, styles.bar]}>
          <InlineNotice tone={noticeTone} body={notice} />
        </View>
      ) : null}

      <ScrollView
        ref={pagerRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(event) => {
          const next = Math.round(
            event.nativeEvent.contentOffset.x / Math.max(1, pagerWidth),
          );
          setIndex(Math.max(0, Math.min(draft.exercises.length - 1, next)));
        }}
        style={styles.pager}
        onLayout={(event) => setPagerWidth(event.nativeEvent.layout.width)}
      >
        {draft.exercises.map((block) => (
          <View key={block.id} style={[styles.page, { width: pagerWidth }]}>
            <ScrollView
              contentContainerStyle={styles.pageContent}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.exerciseHead}>
                <View style={styles.exerciseIcon}>
                  <Icon name="train" size={22} color={colors.primary} strokeWidth={1.9} />
                  <AppText style={styles.exerciseNumber}>
                    {String(draft.exercises.findIndex((item) => item.id === block.id) + 1).padStart(
                      2,
                      '0',
                    )}
                  </AppText>
                </View>
                <View style={styles.exerciseText}>
                  <AppText variant="h2" numberOfLines={2}>
                    {exerciseDisplayName(block.exercise, locale)}
                  </AppText>
                  <AppText variant="tiny" tone="muted">
                    {t('training.setCount', { count: block.sets.length })}
                  </AppText>
                </View>
                {block.exercise.liftKey ? (
                  <Badge
                    label={t(`home.rank.lifts.${block.exercise.liftKey}`)}
                    tone="primary"
                  />
                ) : null}
              </View>

              {block.exercise.gifUrl ? (
                <View style={styles.demoCard}>
                  <Image
                    source={{ uri: block.exercise.gifUrl }}
                    style={styles.demoImage}
                    contentFit="contain"
                    transition={150}
                    loading="eager"
                    accessibilityLabel={exerciseDisplayName(block.exercise, locale)}
                  />
                </View>
              ) : null}

              <View style={styles.setList}>
                {block.sets.map((set, setIndex) => {
                  const previous = previousWeightForSet(draft, block.id, set.id);
                  return (
                    <Card
                      key={set.id}
                      padding="md"
                      tone={set.completed ? 'accent' : 'default'}
                      style={styles.setCard}
                    >
                      <View style={styles.setHead}>
                        <AppText style={styles.setNumber}>
                          {String(setIndex + 1).padStart(2, '0')}
                        </AppText>
                        <AppText variant="smallStrong" style={styles.setTitle}>
                          {t('training.setNumber', { number: setIndex + 1 })}
                        </AppText>
                        <Pressable
                          onPress={() => toggleSet(block.id, set.id)}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: set.completed }}
                          accessibilityLabel={t(
                            set.completed
                              ? 'training.player.undoSet'
                              : 'training.player.completeSet',
                            { number: setIndex + 1 },
                          )}
                          style={({ pressed }) => [
                            styles.checkButton,
                            set.completed && styles.checkButtonDone,
                            pressed && styles.pressed,
                          ]}
                        >
                          <Icon
                            name="check"
                            size={18}
                            color={set.completed ? colors.onPrimary : colors.textDim}
                            strokeWidth={2.6}
                          />
                        </Pressable>
                      </View>

                      <View style={styles.fields}>
                        <View style={styles.weightBlock}>
                          <LogField
                            containerStyle={styles.weightField}
                            label={t('training.loadLabel')}
                            unit="kg"
                            value={set.weightKg}
                            onChangeText={(weightKg) =>
                              changeSet(block.id, set.id, { weightKg })
                            }
                            inputMode="decimal"
                            maxLength={6}
                            accessibilityLabel={t('training.setWeightA11y', {
                              number: setIndex + 1,
                            })}
                          />
                          <View style={styles.quickRow}>
                            <Pressable
                              onPress={() =>
                                changeSet(block.id, set.id, {
                                  weightKg: adjustWeight(set.weightKg),
                                })
                              }
                              accessibilityRole="button"
                              accessibilityLabel={t('training.player.quickAdd')}
                              style={({ pressed }) => [
                                styles.quickChip,
                                pressed && styles.pressed,
                              ]}
                            >
                              <Icon name="plus" size={13} color={colors.primary} strokeWidth={2.4} />
                              <AppText style={styles.quickChipText}>2.5</AppText>
                            </Pressable>

                            {previous !== null ? (
                              <Pressable
                                onPress={() => copyPrevious(block.id, set.id)}
                                accessibilityRole="button"
                                accessibilityLabel={t('training.player.copyPrevious')}
                                style={({ pressed }) => [
                                  styles.quickChip,
                                  pressed && styles.pressed,
                                ]}
                              >
                                <Icon
                                  name="copy"
                                  size={13}
                                  color={colors.textMuted}
                                  strokeWidth={2}
                                />
                                <AppText style={styles.quickChipText}>
                                  {t('training.player.copyShort')}
                                </AppText>
                              </Pressable>
                            ) : null}

                            {block.sets.length > 1 ? (
                              <Pressable
                                onPress={() => removeSet(block.id, set.id)}
                                accessibilityRole="button"
                                accessibilityLabel={t('training.removeSet')}
                                style={({ pressed }) => [
                                  styles.quickChip,
                                  pressed && styles.pressed,
                                ]}
                              >
                                <Icon name="trash" size={13} color={colors.textDim} strokeWidth={2} />
                              </Pressable>
                            ) : null}
                          </View>
                        </View>

                        <LogField
                          containerStyle={styles.repsField}
                          label={t('training.reps')}
                          value={set.reps}
                          onChangeText={(reps) => changeSet(block.id, set.id, { reps })}
                          keyboardType="number-pad"
                          inputMode="numeric"
                          maxLength={3}
                          accessibilityLabel={t('training.setRepsA11y', {
                            number: setIndex + 1,
                          })}
                        />
                      </View>

                      <View style={styles.repPresets}>
                        <AppText variant="tiny" tone="dim">
                          {t('training.player.quickReps')}
                        </AppText>
                        <View style={styles.repChipRow}>
                          {REP_PRESETS.map((preset) => {
                            const active = set.reps === String(preset);
                            return (
                              <Pressable
                                key={preset}
                                onPress={() =>
                                  changeSet(block.id, set.id, { reps: String(preset) })
                                }
                                accessibilityRole="button"
                                accessibilityState={{ selected: active }}
                                accessibilityLabel={t('training.player.setReps', {
                                  reps: preset,
                                })}
                                style={({ pressed }) => [
                                  styles.repChip,
                                  active && styles.repChipActive,
                                  pressed && styles.pressed,
                                ]}
                              >
                                <AppText
                                  style={[
                                    styles.repChipText,
                                    active && styles.repChipTextActive,
                                  ]}
                                >
                                  {preset}
                                </AppText>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>
                    </Card>
                  );
                })}
              </View>

              <Pressable
                onPress={() => addSet(block)}
                accessibilityRole="button"
                accessibilityLabel={t('training.addSet')}
                style={({ pressed }) => [styles.addSet, pressed && styles.pressed]}
              >
                <Icon name="plus" size={17} color={colors.text} strokeWidth={2.2} />
                <AppText variant="smallStrong">{t('training.addSet')}</AppText>
              </Pressable>
            </ScrollView>
          </View>
        ))}
      </ScrollView>

      <View style={[styles.footer, styles.bar]}>
        {rest ? (
          <RestTimer
            seconds={restSeconds}
            total={rest.total}
            onAdd={extendRest}
            onSkip={() => setRest(null)}
          />
        ) : null}

        <View style={styles.dotsRow}>
          {draft.exercises.map((block, dotIndex) => (
            <Pressable
              key={block.id}
              onPress={() => goTo(dotIndex)}
              accessibilityRole="button"
              accessibilityLabel={exerciseDisplayName(block.exercise, locale)}
              style={[
                styles.dot,
                dotIndex === index && styles.dotActive,
                dotIndex < index && styles.dotDone,
              ]}
            />
          ))}
        </View>

        <View style={styles.footerButtons}>
          <Button
            label={t('training.player.prev')}
            variant="secondary"
            onPress={() => goTo(index - 1)}
            disabled={index <= 0}
            icon={<Icon name="arrow-left" size={17} color={colors.text} strokeWidth={2.2} />}
            style={styles.footerButton}
          />
          {isLast ? (
            <Button
              label={t('training.player.finish')}
              onPress={() => void finish()}
              loading={saving}
              disabled={saving}
              icon={
                <Icon name="check" size={18} color={colors.onPrimary} strokeWidth={2.6} />
              }
              style={styles.footerButton}
            />
          ) : (
            <Button
              label={t('training.player.next')}
              onPress={() => goTo(index + 1)}
              iconRight={
                <Icon name="arrow-right" size={17} color={colors.onPrimary} strokeWidth={2.2} />
              }
              style={styles.footerButton}
            />
          )}
        </View>

        <AppText variant="tiny" tone="dim" align="center">
          {t('training.player.finishHint')}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  closeButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  headerText: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  headerMeta: {
    alignItems: 'flex-end',
    gap: 1,
  },
  timerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginBottom: 2,
    borderRadius: radii.pill,
    backgroundColor: colors.limeSurface,
    borderWidth: 1,
    borderColor: 'rgba(216, 251, 103, 0.28)',
  },
  timerText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    lineHeight: 16,
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  progressWrap: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  noticeWrap: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  pager: {
    flex: 1,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },
  bar: {
    width: '100%',
    maxWidth: layout.maxContentWidth + spacing.md * 2,
    alignSelf: 'center',
  },
  page: {
    flex: 1,
  },
  pageContent: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.lg,
    gap: spacing.md,
  },
  exerciseHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  exerciseIcon: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    backgroundColor: colors.limeSurface,
    borderWidth: 1,
    borderColor: 'rgba(216, 251, 103, 0.24)',
  },
  exerciseNumber: {
    position: 'absolute',
    bottom: 2,
    right: 6,
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    lineHeight: 13,
    color: colors.primary,
  },
  exerciseText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  setList: {
    gap: spacing.sm,
  },
  demoCard: {
    height: 190,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceSunken,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  demoImage: {
    width: '100%',
    height: '100%',
  },
  repPresets: {
    gap: 6,
  },
  repChipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  repChip: {
    minWidth: 44,
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceSunken,
    borderWidth: 1,
    borderColor: colors.border,
  },
  repChipActive: {
    backgroundColor: colors.limeSurface,
    borderColor: colors.primary,
  },
  repChipText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    lineHeight: 16,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  repChipTextActive: {
    color: colors.primary,
  },
  setCard: {
    gap: spacing.sm,
  },
  setHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  setNumber: {
    fontFamily: fonts.display,
    fontSize: 18,
    lineHeight: 22,
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  setTitle: {
    flex: 1,
  },
  checkButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceSunken,
    borderWidth: 1,
    borderColor: colors.border,
  },
  checkButtonDone: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  fields: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  weightBlock: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  weightField: {
    flex: 1,
  },
  repsField: {
    width: 104,
    flexShrink: 0,
  },
  quickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceSunken,
    borderWidth: 1,
    borderColor: colors.border,
  },
  quickChipText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    lineHeight: 15,
    color: colors.text,
  },
  addSet: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  footer: {
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.bgDeep,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceRaised,
  },
  dotActive: {
    width: 22,
    backgroundColor: colors.primary,
  },
  dotDone: {
    backgroundColor: colors.primaryDeep,
  },
  footerButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  footerButton: {
    flex: 1,
  },
  pressed: {
    opacity: 0.8,
  },
});
