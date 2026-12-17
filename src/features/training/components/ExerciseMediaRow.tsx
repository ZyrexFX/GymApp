import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, fonts, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Icon } from '@/shared/ui/Icon';
import { exerciseDescription, exerciseDisplayName } from '../lib/exercise';
import type { WorkoutExerciseInfo } from '../types';

const MUSCLE_KEYS: Record<string, string> = {
  'cardiovascular system': 'cardiovascular',
  'latissimus dorsi': 'latissimus',
  'upper back': 'upper_back',
};

const EQUIPMENT_KEYS: Record<string, string> = {
  'ab wheel': 'ab_wheel',
  'leverage machine': 'leverage_machine',
  'sled machine': 'sled_machine',
};

function detailKey(value: string): string {
  const normalized = value.trim().toLowerCase();
  return (
    MUSCLE_KEYS[normalized] ??
    EQUIPMENT_KEYS[normalized] ??
    normalized.replace(/[^a-z0-9]+/g, '_')
  );
}

export function ExerciseMediaRow({
  exercise,
  compact = false,
}: {
  exercise: WorkoutExerciseInfo;
  compact?: boolean;
}) {
  const { t, locale } = useI18n();
  const name = exerciseDisplayName(exercise, locale);
  const description = exerciseDescription(exercise, locale);
  const targetMuscles = exercise.targetMuscles ?? [];
  const equipments = exercise.equipments ?? [];

  const musclesLabel = targetMuscles
    .map((value) => t(`training.muscles.${detailKey(value)}`))
    .join(', ');
  const equipmentLabel = equipments
    .map((value) => t(`training.equipments.${detailKey(value)}`))
    .join(', ');

  return (
    <View style={styles.row}>
      <View style={[styles.media, compact && styles.mediaCompact]}>
        {exercise.gifUrl ? (
          <Image
            source={{ uri: exercise.gifUrl }}
            style={styles.image}
            contentFit="contain"
            transition={120}
            loading="eager"
            accessibilityLabel={name}
            accessibilityIgnoresInvertColors
          />
        ) : (
          <Icon name="train" size={22} color={colors.primary} strokeWidth={1.9} />
        )}
      </View>

      <View style={styles.text}>
        {description ? (
          <AppText variant="small" style={styles.description}>
            {description}
          </AppText>
        ) : null}
        {targetMuscles.length > 0 || equipments.length > 0 ? (
          <View style={styles.meta}>
            {targetMuscles.length > 0 ? (
              <AppText variant="tiny" tone="muted">
                {t('training.details.musclesLabel')}: {musclesLabel}
              </AppText>
            ) : null}
            {equipments.length > 0 ? (
              <AppText variant="tiny" tone="dim">
                {t('training.details.equipmentLabel')}: {equipmentLabel}
              </AppText>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  media: {
    width: 88,
    height: 88,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
    overflow: 'hidden',
  },
  mediaCompact: {
    width: 68,
    height: 68,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  text: {
    flex: 1,
    minWidth: 0,
    gap: 5,
    paddingTop: 1,
  },
  description: {
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 17,
    color: colors.text,
  },
  meta: {
    gap: 1,
  },
});
