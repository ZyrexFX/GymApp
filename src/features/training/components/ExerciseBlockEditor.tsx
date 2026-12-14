import { Pressable, StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, fonts, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Icon } from '@/shared/ui/Icon';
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
  const name = exerciseDisplayName(block.exercise, locale);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.iconBox}>
          <Icon name="train" size={20} color={colors.primary} strokeWidth={2.2} />
        </View>
        <AppText style={styles.title} numberOfLines={2}>
          {name}
        </AppText>
        <View style={styles.chip}>
          <AppText style={styles.chipText}>
            {t('training.setCount', { count: block.sets.length })}
          </AppText>
        </View>
        <Pressable
          onPress={onRemoveExercise}
          accessibilityRole="button"
          accessibilityLabel={t('training.removeExercise', { name })}
          style={({ pressed }) => [styles.remove, pressed && styles.removePressed]}
        >
          <Icon name="trash" size={15} color={colors.textDim} strokeWidth={2} />
        </Pressable>
      </View>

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
                onChange={(patch) => onChangeSet(set.id, patch)}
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
    alignItems: 'center',
    gap: 10,
  },
  iconBox: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
    backgroundColor: colors.limeSurface,
    borderWidth: 1,
    borderColor: 'rgba(216, 251, 103, 0.22)',
  },
  title: {
    flex: 1,
    minWidth: 0,
    fontFamily: fonts.bodySemiBold,
    fontSize: 16,
    lineHeight: 21,
    color: colors.text,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.limeSurface,
  },
  chipText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    lineHeight: 15,
    color: colors.primary,
  },
  remove: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
  },
  removePressed: {
    backgroundColor: colors.surfaceRaised,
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
