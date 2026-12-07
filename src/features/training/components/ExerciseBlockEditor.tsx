import { Plus, Trash2 } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { exerciseDisplayName } from '../lib/exercise';
import type { WorkoutExerciseDraft, WorkoutSetDraft } from '../types';
import { SetEditorRow } from './SetEditorRow';

export type SetFieldError = {
  setId: string;
  field: 'weight' | 'reps';
  message: string;
};

export function ExerciseBlockEditor({
  block,
  errors,
  onChangeSet,
  onRemoveSet,
  onAddSet,
  onRemoveExercise,
}: {
  block: WorkoutExerciseDraft;
  errors: SetFieldError[];
  onChangeSet: (setId: string, patch: Partial<WorkoutSetDraft>) => void;
  onRemoveSet: (setId: string) => void;
  onAddSet: () => void;
  onRemoveExercise: () => void;
}) {
  const { t, locale } = useI18n();

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.titleWrap}>
          <AppText variant="h3">{exerciseDisplayName(block.exercise, locale)}</AppText>
          <View style={styles.badges}>
            {block.exercise.liftKey ? (
              <Badge label={t(`training.lifts.${block.exercise.liftKey}`)} tone="primary" />
            ) : null}
            <Badge
              label={t('training.setCount', { count: block.sets.length })}
              tone="neutral"
            />
          </View>
        </View>
        <Pressable
          onPress={onRemoveExercise}
          accessibilityRole="button"
          accessibilityLabel={t('training.removeExercise', {
            name: exerciseDisplayName(block.exercise, locale),
          })}
          style={({ pressed }) => [styles.remove, pressed && styles.removePressed]}
        >
          <Trash2 size={18} color={colors.dangerSoft} strokeWidth={2} />
        </Pressable>
      </View>

      <View style={styles.sets}>
        {block.sets.length === 0 ? (
          <AppText variant="small" tone="dim">
            {t('training.noSets')}
          </AppText>
        ) : (
          block.sets.map((set, index) => {
            const error = errors.find((item) => item.setId === set.id);
            return (
              <SetEditorRow
                key={set.id}
                set={set}
                index={index}
                error={error ? { field: error.field, message: error.message } : undefined}
                onChange={(patch) => onChangeSet(set.id, patch)}
                onRemove={() => onRemoveSet(set.id)}
              />
            );
          })
        )}
      </View>

      <View style={styles.addWrap}>
        <Button
          label={t('training.addSet')}
          variant="secondary"
          size="sm"
          icon={<Plus size={16} color={colors.text} strokeWidth={2} />}
          onPress={onAddSet}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  titleWrap: {
    flex: 1,
    gap: 6,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  remove: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
  },
  removePressed: {
    backgroundColor: colors.surfaceRaised,
  },
  sets: {
    gap: spacing.sm,
  },
  addWrap: {
    alignItems: 'flex-start',
  },
});
