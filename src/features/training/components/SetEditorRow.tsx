import { Pressable, StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatNumber } from '@/shared/i18n/format';
import { colors, fonts, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Icon } from '@/shared/ui/Icon';
import { adjustWeight, REP_PRESETS, QUICK_WEIGHT_ADDS } from '../lib/player';
import type { WorkoutSetDraft } from '../types';
import { LogField } from './LogField';

export function SetEditorRow({
  set,
  index,
  error,
  quickAdd = false,
  canCopyPrevious = false,
  onChange,
  onCopyPrevious,
  onToggleComplete,
  onRemove,
}: {
  set: WorkoutSetDraft;
  index: number;
  error?: { field: 'weight' | 'reps'; message: string };
  quickAdd?: boolean;
  canCopyPrevious?: boolean;
  onChange: (patch: Partial<WorkoutSetDraft>) => void;
  onCopyPrevious?: () => void;
  /** Tampilkan tombol selesai set. Hanya untuk sesi latihan aktif. */
  onToggleComplete?: () => void;
  onRemove: () => void;
}) {
  const { t, locale } = useI18n();
  const number = String(index + 1).padStart(2, '0');

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <AppText style={styles.number}>{number}</AppText>
        <View style={styles.field}>
          <LogField
            containerStyle={styles.fieldInner}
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
          {quickAdd ? (
            <View style={styles.quickRow}>
              {QUICK_WEIGHT_ADDS.map((step) => (
                <Pressable
                  key={step}
                  onPress={() => onChange({ weightKg: adjustWeight(set.weightKg, step) })}
                  accessibilityRole="button"
                  accessibilityLabel={t('training.active.quickAddWeight', {
                    amount: formatNumber(step, locale, { maximumFractionDigits: 2 }),
                  })}
                  testID={`set-${number}-weight-plus-${step}`}
                  style={({ pressed }) => [styles.weightChip, pressed && styles.chipPressed]}
                >
                  <Icon name="plus" size={11} color={colors.primary} strokeWidth={2.4} />
                  <AppText style={styles.weightChipText}>
                    {formatNumber(step, locale, { maximumFractionDigits: 2 })}
                  </AppText>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
        <View style={styles.field}>
          <LogField
            containerStyle={styles.fieldInner}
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
          {quickAdd ? (
            <View style={styles.quickRow}>
              {REP_PRESETS.map((preset) => {
                const active = set.reps === String(preset);
                return (
                  <Pressable
                    key={preset}
                    onPress={() => onChange({ reps: String(preset) })}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={t('training.active.setReps', { reps: preset })}
                    testID={`set-${number}-reps-${preset}`}
                    style={({ pressed }) => [
                      styles.repChip,
                      active && styles.chipActive,
                      pressed && styles.chipPressed,
                    ]}
                  >
                    <AppText style={[styles.repChipText, active && styles.chipActiveText]}>
                      {preset}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </View>
        {onToggleComplete ? (
          <Pressable
            onPress={onToggleComplete}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: set.completed }}
            accessibilityLabel={t(
              set.completed ? 'training.active.undoSet' : 'training.active.completeSet',
              { number: index + 1 },
            )}
            testID={`set-${number}-complete`}
            style={({ pressed }) => [styles.check, pressed && styles.checkPressed]}
          >
            <View style={[styles.checkCircle, set.completed && styles.checkCircleDone]}>
              <Icon
                name="check"
                size={15}
                color={set.completed ? colors.onPrimary : colors.textDim}
                strokeWidth={2.6}
              />
            </View>
          </Pressable>
        ) : null}
        <Pressable
          onPress={onRemove}
          accessibilityRole="button"
          accessibilityLabel={t('training.removeSet')}
          style={({ pressed }) => [styles.remove, pressed && styles.removePressed]}
        >
          <Icon name="close" size={14} color={colors.textDim} strokeWidth={2} />
        </Pressable>
      </View>
      {quickAdd && canCopyPrevious && onCopyPrevious ? (
        <Pressable
          onPress={onCopyPrevious}
          accessibilityRole="button"
          accessibilityLabel={t('training.active.copyPreviousA11y', { number: index + 1 })}
          testID={`set-${number}-copy-previous`}
          style={({ pressed }) => [styles.copyChip, pressed && styles.chipPressed]}
        >
          <Icon name="copy" size={13} color={colors.textMuted} strokeWidth={2} />
          <AppText style={styles.copyChipText}>{t('training.active.copyPrevious')}</AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  number: {
    width: 22,
    minHeight: 44,
    textAlign: 'center',
    textAlignVertical: 'center',
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    lineHeight: 16,
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  field: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  fieldInner: {
    width: '100%',
  },
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 3,
  },
  weightChip: {
    minHeight: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 5,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
  },
  weightChipText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    lineHeight: 13,
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  repChip: {
    minHeight: 24,
    minWidth: 22,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
  },
  repChipText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    lineHeight: 13,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  chipActive: {
    borderColor: colors.primary,
    backgroundColor: colors.limeSurface,
  },
  chipActiveText: {
    color: colors.primary,
  },
  chipPressed: {
    backgroundColor: colors.surfaceRaised,
  },
  copyChip: {
    alignSelf: 'flex-end',
    minHeight: 28,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
  },
  copyChipText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    lineHeight: 13,
    color: colors.textMuted,
  },
  check: {
    width: 30,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
  },
  checkCircle: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceSunken,
  },
  checkCircleDone: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  checkPressed: {
    backgroundColor: colors.surfaceRaised,
  },
  remove: {
    width: 22,
    height: 44,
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
