import { Pressable, StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, fonts, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Icon } from '@/shared/ui/Icon';
import type { WorkoutSetDraft } from '../types';
import { LogField } from './LogField';

export function SetEditorRow({
  set,
  index,
  error,
  onChange,
  onRemove,
}: {
  set: WorkoutSetDraft;
  index: number;
  error?: { field: 'weight' | 'reps'; message: string };
  onChange: (patch: Partial<WorkoutSetDraft>) => void;
  onRemove: () => void;
}) {
  const { t } = useI18n();
  const number = String(index + 1).padStart(2, '0');

  return (
    <View style={styles.row}>
      <AppText style={styles.number}>{number}</AppText>
      <LogField
        containerStyle={styles.field}
        label={t('training.loadLabel')}
        value={set.weightKg}
        onChangeText={(weightKg) => onChange({ weightKg })}
        placeholder="0"
        keyboardType="decimal-pad"
        inputMode="decimal"
        maxLength={6}
        unit={t('units.kg')}
        error={error?.field === 'weight' ? error.message : undefined}
        accessibilityLabel={t('training.setWeightA11y', {
          number: index + 1,
        })}
      />
      <LogField
        containerStyle={styles.field}
        label={t('training.reps')}
        value={set.reps}
        onChangeText={(reps) => onChange({ reps })}
        placeholder="0"
        keyboardType="number-pad"
        inputMode="numeric"
        maxLength={3}
        error={error?.field === 'reps' ? error.message : undefined}
        accessibilityLabel={t('training.setRepsA11y', {
          number: index + 1,
        })}
      />
      <Pressable
        onPress={onRemove}
        accessibilityRole="button"
        accessibilityLabel={t('training.removeSet')}
        style={({ pressed }) => [styles.remove, pressed && styles.removePressed]}
      >
        <Icon name="close" size={14} color={colors.textDim} strokeWidth={2} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  number: {
    width: 22,
    textAlign: 'center',
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    lineHeight: 16,
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  field: {
    flex: 1,
    minWidth: 0,
  },
  remove: {
    width: 22,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
    opacity: 0.7,
  },
  removePressed: {
    backgroundColor: colors.surfaceRaised,
    opacity: 1,
  },
});
