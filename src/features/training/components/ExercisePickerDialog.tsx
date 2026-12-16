import { Image } from 'expo-image';
import { useEffect, useMemo, useState } from 'react';
import { Icon } from '@/shared/ui/Icon';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { TextField } from '@/shared/ui/TextField';
import { exerciseDisplayName } from '../lib/exercise';
import type { ExerciseRow } from '../types';

export function ExercisePickerDialog({
  visible,
  exercises,
  usedExerciseIds,
  onSelect,
  onClose,
}: {
  visible: boolean;
  exercises: ExerciseRow[];
  usedExerciseIds: string[];
  onSelect: (exercise: ExerciseRow) => void;
  onClose: () => void;
}) {
  const { t, locale } = useI18n();
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (visible) setSearch('');
  }, [visible]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return exercises;

    return exercises.filter((exercise) => {
      const haystack = `${exercise.name_en} ${exercise.name_id} ${exercise.slug}`.toLowerCase();
      return haystack.includes(query);
    });
  }, [exercises, search]);

  return (
    <Dialog
      visible={visible}
      title={t('training.chooseExercise')}
      subtitle={t('training.chooseExerciseBody')}
      onClose={onClose}
      footer={<Button label={t('common.close')} variant="ghost" onPress={onClose} />}
    >
      <TextField
        label={t('common.search')}
        value={search}
        onChangeText={setSearch}
        placeholder={t('training.searchExercise')}
        autoCapitalize="none"
        autoCorrect={false}
        icon={<Icon name="search" size={18} color={colors.textDim} strokeWidth={2} />}
      />

      {filtered.length === 0 ? (
        <AppText variant="small" tone="muted" style={styles.empty}>
          {t('training.noExerciseResults')}
        </AppText>
      ) : (
        <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
          {filtered.map((exercise) => {
            const used = usedExerciseIds.includes(exercise.id);
            const liftKey = exercise.lift_key;

            return (
              <Pressable
                key={exercise.id}
                onPress={() => {
                  if (!used) onSelect(exercise);
                }}
                disabled={used}
                accessibilityRole="button"
                accessibilityLabel={exerciseDisplayName(
                  { nameEn: exercise.name_en, nameId: exercise.name_id },
                  locale,
                )}
                accessibilityState={{ disabled: used }}
                style={({ pressed }) => [
                  styles.row,
                  pressed && !used ? styles.rowPressed : null,
                  used ? styles.rowUsed : null,
                ]}
              >
                <View style={styles.thumb}>
                  {exercise.gif_url ? (
                    <Image
                      source={{ uri: exercise.gif_url }}
                      style={styles.thumbImage}
                      contentFit="cover"
                      transition={120}
                      loading="eager"
                      accessibilityIgnoresInvertColors
                    />
                  ) : (
                    <Icon name="train" size={18} color={colors.textDim} strokeWidth={1.9} />
                  )}
                </View>
                <View style={styles.rowText}>
                  <AppText variant="smallStrong">
                    {exerciseDisplayName(
                      { nameEn: exercise.name_en, nameId: exercise.name_id },
                      locale,
                    )}
                  </AppText>
                  <AppText variant="tiny">
                    {t(`training.categories.${exercise.category}`)}
                    {exercise.is_compound ? ` · ${t('training.compound')}` : ''}
                  </AppText>
                </View>
                {liftKey ? (
                  <Badge label={t(`training.lifts.${liftKey}`)} tone="primary" />
                ) : null}
                {used ? <Badge label={t('training.added')} tone="neutral" /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </Dialog>
  );
}

const styles = StyleSheet.create({
  list: {
    maxHeight: 340,
  },
  listContent: {
    gap: spacing.xs,
    paddingRight: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 58,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
  },
  rowPressed: {
    backgroundColor: colors.surfaceRaised,
  },
  rowUsed: {
    opacity: 0.55,
  },
  thumb: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  empty: {
    paddingVertical: spacing.md,
  },
});
