import { X } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Checkbox } from '@/shared/ui/Checkbox';
import { TextField } from '@/shared/ui/TextField';
import type { WorkoutSetDraft } from '../types';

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

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <AppText variant="tiny" tone="primarySoft">
          {t('training.setNumber', { number: index + 1 })}
        </AppText>
        <Pressable
          onPress={onRemove}
          accessibilityRole="button"
          accessibilityLabel={t('training.removeSet')}
          style={({ pressed }) => [styles.remove, pressed && styles.removePressed]}
        >
          <X size={17} color={colors.textMuted} strokeWidth={2} />
        </Pressable>
      </View>

      <View style={styles.inputs}>
        <TextField
          containerStyle={styles.field}
          label={t('training.weight')}
          value={set.weightKg}
          onChangeText={(value) => onChange({ weightKg: value })}
          placeholder="60"
          keyboardType="decimal-pad"
          inputMode="decimal"
          error={error?.field === 'weight' ? error.message : undefined}
        />
        <TextField
          containerStyle={styles.field}
          label={t('training.reps')}
          value={set.reps}
          onChangeText={(value) => onChange({ reps: value })}
          placeholder="5"
          keyboardType="number-pad"
          inputMode="numeric"
          error={error?.field === 'reps' ? error.message : undefined}
        />
      </View>

      <Checkbox
        checked={set.completed}
        onChange={(completed) => onChange({ completed })}
        label={t('training.done')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 24,
  },
  remove: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
  },
  removePressed: {
    backgroundColor: colors.surfaceRaised,
  },
  inputs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  field: {
    flexGrow: 1,
    flexBasis: 120,
    minWidth: 96,
  },
});
