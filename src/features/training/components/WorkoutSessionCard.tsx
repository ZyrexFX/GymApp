import { StyleSheet, View } from 'react-native';

import { Icon } from '@/shared/ui/Icon';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatDate, formatNumber } from '@/shared/i18n/format';
import { colors, fonts, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { exerciseDisplayName } from '../lib/exercise';
import type { SavedWorkout, SavedWorkoutSet } from '../types';

export function WorkoutSessionCard({
  workout,
  onOpen,
  onDelete,
}: {
  workout: SavedWorkout;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const { t, locale } = useI18n();

  const groups = new Map<string, { sets: SavedWorkoutSet[] }>();
  for (const set of workout.sets) {
    const group = groups.get(set.exercise.id) ?? { sets: [] };
    group.sets.push(set);
    groups.set(set.exercise.id, group);
  }

  const completed = workout.sets.filter((set) => set.completed).length;
  const liftKeys = Array.from(
    new Set(
      workout.sets
        .map((set) => set.exercise.liftKey)
        .filter((key): key is NonNullable<typeof key> => key !== null),
    ),
  );
  const visibleGroups = Array.from(groups.entries()).slice(0, 3);
  const hiddenGroups = groups.size - visibleGroups.length;

  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <View style={styles.headText}>
          <AppText style={styles.title}>{workout.name}</AppText>
          <View style={styles.dateRow}>
            <Icon name="calendar" size={14} color={colors.textDim} strokeWidth={2} />
            <AppText variant="tiny">
              {formatDate(workout.performedAt, locale, {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </AppText>
          </View>
        </View>
        <View style={styles.badges}>
          {liftKeys.map((key) => (
            <Badge key={key} label={t(`training.lifts.${key}`)} tone="primary" />
          ))}
          <Badge
            label={t('training.setsCompleted', { completed, total: workout.sets.length })}
            tone={completed === workout.sets.length ? 'accent' : 'neutral'}
          />
        </View>
      </View>

      <View style={styles.exercises}>
        {visibleGroups.map(([exerciseId, group]) => {
          const exercise = group.sets[0].exercise;
          return (
            <View key={exerciseId} style={styles.exerciseRow}>
              <AppText variant="smallStrong" numberOfLines={1} style={styles.exerciseName}>
                {exerciseDisplayName(exercise, locale)}
              </AppText>
              <AppText variant="tiny" style={styles.setList} numberOfLines={2}>
                {group.sets
                  .map(
                    (set) =>
                      `${formatNumber(set.weightKg, locale)} kg × ${formatNumber(set.reps, locale)}`,
                  )
                  .join(' · ')}
              </AppText>
            </View>
          );
        })}
        {hiddenGroups > 0 ? (
          <AppText variant="tiny">
            {t('training.moreExercises', { count: hiddenGroups })}
          </AppText>
        ) : null}
      </View>

      <View style={styles.actions}>
        <Button
          label={t('training.editSession')}
          variant="secondary"
          size="sm"
          icon={<Icon name="edit" size={15} color={colors.text} strokeWidth={2} />}
          onPress={onOpen}
        />
        <Button
          label={t('training.deleteSession')}
          variant="ghost"
          size="sm"
          icon={<Icon name="trash" size={15} color={colors.textMuted} strokeWidth={2} />}
          onPress={onDelete}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 10,
    padding: 14,
    borderRadius: radii.lg,
  },
  title: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    lineHeight: 20,
    color: colors.text,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  headText: {
    flexShrink: 1,
    gap: 4,
    minWidth: 0,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  exercises: {
    gap: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  exerciseRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    gap: 6,
  },
  exerciseName: {
    minWidth: 110,
    flexShrink: 0,
  },
  setList: {
    flex: 1,
    minWidth: 120,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    borderRadius: radii.md,
  },
});
