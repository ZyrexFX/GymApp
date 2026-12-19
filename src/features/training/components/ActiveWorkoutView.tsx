import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatClock, formatNumber } from '@/shared/i18n/format';
import { colors, fonts, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Icon } from '@/shared/ui/Icon';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import {
  extendRestState,
  previousSetForSet,
  restSecondsRemaining,
  startRestState,
  subtractRestState,
  workoutElapsedSeconds,
  type RestState,
} from '../lib/player';
import { summaryOfDraft } from '../lib/workoutDraft';
import type { WorkoutDraft, WorkoutSetDraft } from '../types';
import { ExerciseBlockEditor, type SetFieldError } from './ExerciseBlockEditor';
import { RestTimer } from './RestTimer';

function currentMs(): number {
  return Date.now();
}

/** Timer dipisah agar detak per detik tidak merender ulang kartu exercise dan input. */
function WorkoutTimer({ startedAt }: { startedAt?: string | null }) {
  const { t } = useI18n();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(currentMs()), 1000);
    return () => clearInterval(timer);
  }, []);

  const elapsedSeconds = workoutElapsedSeconds(startedAt, new Date(now));

  return (
    <View
      style={styles.timerChip}
      accessibilityLabel={t('training.active.timer')}
      accessibilityLiveRegion="polite"
    >
      <Icon name="timer" size={14} color={colors.primary} strokeWidth={2.2} />
      <AppText style={styles.timerText}>{formatClock(elapsedSeconds)}</AppText>
    </View>
  );
}

export function ActiveWorkoutView({
  draft,
  setErrors,
  notice,
  saving,
  onChangeSet,
  onCopyPreviousSet,
  onRemoveSet,
  onAddSet,
  onRemoveExercise,
  onAddExercise,
  onFinish,
  onCancel,
}: {
  draft: WorkoutDraft;
  setErrors: SetFieldError[];
  notice: { tone: 'warning' | 'danger' | 'success'; body: string } | null;
  saving: boolean;
  onChangeSet: (exerciseDraftId: string, setId: string, patch: Partial<WorkoutSetDraft>) => void;
  onCopyPreviousSet: (exerciseDraftId: string, setId: string) => void;
  onRemoveSet: (exerciseDraftId: string, setId: string) => void;
  onAddSet: (exerciseDraftId: string) => void;
  onRemoveExercise: (exerciseDraftId: string) => void;
  onAddExercise: () => void;
  onFinish: () => void;
  onCancel: () => void;
}) {
  const { t, locale } = useI18n();
  const summary = summaryOfDraft(draft);
  const title = draft.name.trim() || t('training.defaultName');

  const [rest, setRest] = useState<RestState | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!rest) return;
    const timer = setInterval(() => setNow(currentMs()), 1000);
    return () => clearInterval(timer);
  }, [rest]);

  const restSeconds = rest ? restSecondsRemaining(rest, now) : 0;

  useEffect(() => {
    if (rest && restSeconds <= 0) setRest(null);
  }, [rest, restSeconds]);

  function startRest() {
    const started = currentMs();
    setNow(started);
    setRest(startRestState(started));
  }

  function toggleSetComplete(exerciseDraftId: string, setId: string) {
    const target = draft.exercises
      .find((block) => block.id === exerciseDraftId)
      ?.sets.find((set) => set.id === setId);
    if (!target) return;

    onChangeSet(exerciseDraftId, setId, { completed: !target.completed });
    if (!target.completed) startRest();
  }

  return (
    <View style={styles.root}>
      <Card tone="accent" style={styles.headerCard}>
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <AppText variant="eyebrow" tone="primary">
              {t('training.active.eyebrow')}
            </AppText>
            <AppText variant="h2" numberOfLines={1}>
              {title}
            </AppText>
            <AppText variant="tiny" tone="muted">
              {t('training.active.summary', {
                exercises: summary.exerciseCount,
                completed: summary.completedCount,
                sets: summary.setCount,
                volume: formatNumber(summary.volumeKg, locale, { maximumFractionDigits: 1 }),
              })}
            </AppText>
          </View>
          <WorkoutTimer startedAt={draft.startedAt} />
        </View>
      </Card>

      {rest ? (
        <RestTimer
          seconds={restSeconds}
          total={rest.total}
          onAdd={() => setRest((current) => (current ? extendRestState(current) : current))}
          onSubtract={() => setRest((current) => (current ? subtractRestState(current) : current))}
          onSkip={() => setRest(null)}
        />
      ) : null}

      {notice ? <InlineNotice tone={notice.tone} body={notice.body} /> : null}

      {draft.exercises.length === 0 ? (
        <View style={styles.emptyBlock}>
          <Icon name="train" size={26} color={colors.textDim} strokeWidth={1.8} />
          <AppText variant="smallStrong" style={styles.emptyTitle}>
            {t('training.active.emptyTitle')}
          </AppText>
          <AppText variant="small" tone="muted" style={styles.emptyText}>
            {t('training.active.emptyBody')}
          </AppText>
          <Button
            label={t('training.addExercise')}
            variant="secondary"
            onPress={onAddExercise}
            icon={<Icon name="plus" size={16} color={colors.text} strokeWidth={2.2} />}
          />
        </View>
      ) : (
        <View style={styles.blocks}>
          {draft.exercises.map((block) => (
            <ExerciseBlockEditor
              key={block.id}
              block={block}
              errors={setErrors}
              quickAdd
              canCopyPreviousSet={(setId) => Boolean(previousSetForSet(draft, block.id, setId))}
              onChangeSet={(setId, patch) => onChangeSet(block.id, setId, patch)}
              onCopyPreviousSet={(setId) => onCopyPreviousSet(block.id, setId)}
              onToggleSetComplete={(setId) => toggleSetComplete(block.id, setId)}
              onRemoveSet={(setId) => onRemoveSet(block.id, setId)}
              onAddSet={() => onAddSet(block.id)}
              onRemoveExercise={() => onRemoveExercise(block.id)}
            />
          ))}
        </View>
      )}

      {draft.exercises.length > 0 ? (
        <Button
          label={t('training.addExercise')}
          variant="secondary"
          onPress={onAddExercise}
          fullWidth
          icon={<Icon name="plus" size={17} color={colors.text} strokeWidth={2.2} />}
        />
      ) : null}

      <View style={styles.finishBlock}>
        <Button
          label={saving ? t('common.saving') : t('training.active.finish')}
          onPress={onFinish}
          loading={saving}
          disabled={saving || draft.exercises.length === 0}
          fullWidth
          icon={<Icon name="check" size={18} color={colors.onPrimary} strokeWidth={2.6} />}
        />
        <AppText variant="tiny" tone="dim" align="center">
          {t('training.active.finishHint')}
        </AppText>
        <Button
          label={t('training.active.cancel')}
          variant="ghost"
          size="sm"
          onPress={onCancel}
          disabled={saving}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: spacing.md,
  },
  headerCard: {
    padding: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  headerText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  timerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.bgDeep,
    borderWidth: 1,
    borderColor: 'rgba(216, 251, 103, 0.32)',
  },
  timerText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    lineHeight: 17,
    color: colors.primary,
    fontVariant: ['tabular-nums'],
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
  emptyTitle: {
    marginTop: 2,
  },
  emptyText: {
    textAlign: 'center',
    maxWidth: 320,
    marginBottom: spacing.xs,
  },
  finishBlock: {
    gap: spacing.xs,
    paddingTop: spacing.xs,
  },
});
