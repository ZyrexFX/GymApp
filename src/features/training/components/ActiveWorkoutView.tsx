import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatNumber } from '@/shared/i18n/format';
import { colors, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Icon } from '@/shared/ui/Icon';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { previousSetForSet, type RestState } from '../lib/player';
import { summaryOfDraft } from '../lib/workoutDraft';
import type { WorkoutDraft, WorkoutSetDraft } from '../types';
import { ExerciseBlockEditor, type SetFieldError } from './ExerciseBlockEditor';
import { LiveRestTimer } from './RestTimer';
import { WorkoutTimerChip } from './WorkoutTimerChip';

export function ActiveWorkoutView({
  draft,
  setErrors,
  notice,
  saving,
  rest,
  onRestStart,
  onRestExtend,
  onRestSubtract,
  onRestSkip,
  onRestExpire,
  onTimerHeaderLayout,
  onChangeSet,
  onCopyPreviousSet,
  onRemoveSet,
  onAddSet,
  onRemoveExercise,
  onMoveExercise,
  onAddExercise,
  onFinish,
  onCancel,
}: {
  draft: WorkoutDraft;
  setErrors: SetFieldError[];
  notice: { tone: 'warning' | 'danger' | 'success'; body: string } | null;
  saving: boolean;
  rest: RestState | null;
  onRestStart: () => void;
  onRestExtend: () => void;
  onRestSubtract: () => void;
  onRestSkip: () => void;
  onRestExpire: () => void;
  onTimerHeaderLayout?: (height: number) => void;
  onChangeSet: (exerciseDraftId: string, setId: string, patch: Partial<WorkoutSetDraft>) => void;
  onCopyPreviousSet: (exerciseDraftId: string, setId: string) => void;
  onRemoveSet: (exerciseDraftId: string, setId: string) => void;
  onAddSet: (exerciseDraftId: string) => void;
  onRemoveExercise: (exerciseDraftId: string) => void;
  onMoveExercise: (exerciseDraftId: string, direction: 'up' | 'down') => void;
  onAddExercise: () => void;
  onFinish: () => void;
  onCancel: () => void;
}) {
  const { t, locale } = useI18n();
  const summary = summaryOfDraft(draft);
  const title = draft.name.trim() || t('training.defaultName');

  function toggleSetComplete(exerciseDraftId: string, setId: string) {
    const target = draft.exercises
      .find((block) => block.id === exerciseDraftId)
      ?.sets.find((set) => set.id === setId);
    if (!target) return;

    onChangeSet(exerciseDraftId, setId, { completed: !target.completed });
    if (!target.completed) onRestStart();
  }

  return (
    <View style={styles.root}>
      <View
        style={styles.timerHeader}
        onLayout={(event) => onTimerHeaderLayout?.(event.nativeEvent.layout.height)}
      >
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
            <WorkoutTimerChip startedAt={draft.startedAt} />
          </View>
        </Card>

        {rest ? (
          <LiveRestTimer
            rest={rest}
            onAdd={onRestExtend}
            onSubtract={onRestSubtract}
            onSkip={onRestSkip}
            onExpire={onRestExpire}
          />
        ) : null}
      </View>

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
          {draft.exercises.map((block, blockIndex) => (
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
              canMoveUp={blockIndex > 0}
              canMoveDown={blockIndex < draft.exercises.length - 1}
              onMoveExercise={(direction) => onMoveExercise(block.id, direction)}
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
  timerHeader: {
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
