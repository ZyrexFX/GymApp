import { Pressable, StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, fonts, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Icon } from '@/shared/ui/Icon';
import { exerciseDescription, exerciseDisplayName } from '../lib/exercise';
import type { WorkoutExerciseDraft, WorkoutSetDraft } from '../types';
import { ExerciseMediaRow } from './ExerciseMediaRow';
import { SetEditorRow } from './SetEditorRow';

export type SetFieldError = {
  setId: string;
  field: 'weight' | 'reps';
  message: string;
};

export function ExerciseBlockEditor({
  block,
  errors,
  quickAdd = false,
  canCopyPreviousSet,
  onChangeSet,
  onCopyPreviousSet,
  onToggleSetComplete,
  onRemoveSet,
  onAddSet,
  onRemoveExercise,
  canMoveUp = false,
  canMoveDown = false,
  onMoveExercise,
}: {
  block: WorkoutExerciseDraft;
  errors: SetFieldError[];
  /** Tombol tambah beban/repetisi dan salin cepat untuk sesi aktif. */
  quickAdd?: boolean;
  canCopyPreviousSet?: (setId: string) => boolean;
  onChangeSet: (setId: string, patch: Partial<WorkoutSetDraft>) => void;
  onCopyPreviousSet?: (setId: string) => void;
  /** Tombol tandai selesai set untuk sesi aktif. */
  onToggleSetComplete?: (setId: string) => void;
  onRemoveSet: (setId: string) => void;
  onAddSet: () => void;
  onRemoveExercise: () => void;
  /** Atur urutan blok exercise di sesi atau rutinitas. */
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onMoveExercise?: (direction: 'up' | 'down') => void;
}) {
  const { t, locale } = useI18n();
  const name = exerciseDisplayName(block.exercise, locale);
  const hasMedia = Boolean(
    block.exercise.gifUrl ||
    exerciseDescription(block.exercise, locale) ||
    block.exercise.targetMuscles?.length ||
    block.exercise.equipments?.length,
  );

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headText}>
          <AppText style={styles.title} numberOfLines={2}>
            {name}
          </AppText>
          <View style={styles.chip}>
            <AppText style={styles.chipText}>
              {t('training.setCount', { count: block.sets.length })}
            </AppText>
          </View>
        </View>
        <View style={styles.headerActions}>
          {onMoveExercise ? (
            <>
              <Pressable
                onPress={() => onMoveExercise('up')}
                disabled={!canMoveUp}
                accessibilityRole="button"
                accessibilityState={{ disabled: !canMoveUp }}
                accessibilityLabel={t('training.moveExerciseUp', { name })}
                testID={`move-exercise-up-${block.id}`}
                style={({ pressed }) => [
                  styles.actionButton,
                  !canMoveUp && styles.actionDisabled,
                  pressed && canMoveUp && styles.actionPressed,
                ]}
              >
                <View style={styles.rotateUp}>
                  <Icon name="chevron-down" size={16} color={colors.textMuted} strokeWidth={2.1} />
                </View>
              </Pressable>
              <Pressable
                onPress={() => onMoveExercise('down')}
                disabled={!canMoveDown}
                accessibilityRole="button"
                accessibilityState={{ disabled: !canMoveDown }}
                accessibilityLabel={t('training.moveExerciseDown', { name })}
                testID={`move-exercise-down-${block.id}`}
                style={({ pressed }) => [
                  styles.actionButton,
                  !canMoveDown && styles.actionDisabled,
                  pressed && canMoveDown && styles.actionPressed,
                ]}
              >
                <Icon name="chevron-down" size={16} color={colors.textMuted} strokeWidth={2.1} />
              </Pressable>
            </>
          ) : null}
          <Pressable
            onPress={onRemoveExercise}
            accessibilityRole="button"
            accessibilityLabel={t('training.removeExercise', { name })}
            style={({ pressed }) => [styles.actionButton, pressed && styles.actionPressed]}
          >
            <Icon name="trash" size={15} color={colors.textDim} strokeWidth={2} />
          </Pressable>
        </View>
      </View>

      {hasMedia ? <ExerciseMediaRow exercise={block.exercise} /> : null}

      {block.sets.length === 0 ? (
        <AppText variant="tiny">{t('training.noSets')}</AppText>
      ) : (
        <View style={styles.sets}>
          {block.sets.map((set, index) => {
            const error = errors.find((item) => item.setId === set.id);
            return (
              <SetEditorRow
                key={set.id}
                set={set}
                index={index}
                error={error ? { field: error.field, message: error.message } : undefined}
                quickAdd={quickAdd}
                canCopyPrevious={Boolean(
                  quickAdd && onCopyPreviousSet && canCopyPreviousSet?.(set.id),
                )}
                onChange={(patch) => onChangeSet(set.id, patch)}
                onCopyPrevious={() => onCopyPreviousSet?.(set.id)}
                onToggleComplete={
                  onToggleSetComplete ? () => onToggleSetComplete(set.id) : undefined
                }
                onRemove={() => onRemoveSet(set.id)}
              />
            );
          })}
        </View>
      )}

      <Pressable
        onPress={onAddSet}
        accessibilityRole="button"
        accessibilityLabel={t('training.addSet')}
        style={({ pressed }) => [styles.addSet, pressed && styles.addSetPressed]}
      >
        <Icon name="plus" size={16} color={colors.text} strokeWidth={2.2} />
        <AppText variant="smallStrong">{t('training.addSet')}</AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm + 2,
    padding: spacing.md,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  headText: {
    flex: 1,
    minWidth: 0,
    alignItems: 'flex-start',
    gap: 5,
  },
  title: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 16,
    lineHeight: 21,
    color: colors.text,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.limeSurface,
  },
  chipText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    lineHeight: 15,
    color: colors.primary,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    flexShrink: 0,
  },
  actionButton: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
  },
  actionDisabled: {
    opacity: 0.32,
  },
  actionPressed: {
    backgroundColor: colors.surfaceRaised,
  },
  rotateUp: {
    transform: [{ rotate: '180deg' }],
  },
  sets: {
    gap: spacing.xs,
  },
  addSet: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  addSetPressed: {
    backgroundColor: colors.surfaceRaised,
  },
});
