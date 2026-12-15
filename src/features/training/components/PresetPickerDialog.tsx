import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, fonts, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { Icon } from '@/shared/ui/Icon';
import { summaryOfPreset } from '../lib/workoutPresets';
import type { WorkoutPreset } from '../types';

export function PresetPickerDialog({
  visible,
  presets,
  onUse,
  onStart,
  onDelete,
  onClose,
}: {
  visible: boolean;
  presets: WorkoutPreset[];
  onUse: (preset: WorkoutPreset) => void;
  onStart?: (preset: WorkoutPreset) => void;
  onDelete: (preset: WorkoutPreset) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();

  return (
    <Dialog
      visible={visible}
      title={t('training.presets.chooseTitle')}
      subtitle={t('training.presets.chooseBody')}
      onClose={onClose}
      footer={<Button label={t('common.close')} variant="ghost" onPress={onClose} />}
    >
      {presets.length === 0 ? (
        <AppText variant="small" tone="muted" style={styles.empty}>
          {t('training.presets.empty')}
        </AppText>
      ) : (
        <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
          {presets.map((preset) => {
            const summary = summaryOfPreset(preset);
            return (
              <View key={preset.id} style={styles.row}>
                <Pressable
                  onPress={() => onUse(preset)}
                  accessibilityRole="button"
                  accessibilityLabel={t('training.presets.useNamed', { name: preset.name })}
                  style={({ pressed }) => [styles.rowMain, pressed && styles.rowPressed]}
                >
                  <View style={styles.iconBox}>
                    <Icon name="train" size={17} color={colors.primary} strokeWidth={2.2} />
                  </View>
                  <View style={styles.text}>
                    <AppText variant="smallStrong" numberOfLines={1}>
                      {preset.name}
                    </AppText>
                    <AppText style={styles.meta}>
                      {t('training.presets.meta', {
                        exercises: summary.exerciseCount,
                        sets: summary.setCount,
                      })}
                    </AppText>
                  </View>
                  <Icon name="arrow-right" size={16} color={colors.textDim} strokeWidth={2} />
                </Pressable>
                {onStart ? (
                  <Pressable
                    onPress={() => onStart(preset)}
                    accessibilityRole="button"
                    accessibilityLabel={t('training.presets.startNamed', {
                      name: preset.name,
                    })}
                    style={({ pressed }) => [styles.start, pressed && styles.rowPressed]}
                  >
                    <Icon name="play" size={16} color={colors.onPrimary} strokeWidth={2.2} />
                  </Pressable>
                ) : null}
                <Pressable
                  onPress={() => onDelete(preset)}
                  accessibilityRole="button"
                  accessibilityLabel={t('training.presets.deleteNamed', { name: preset.name })}
                  style={({ pressed }) => [styles.delete, pressed && styles.rowPressed]}
                >
                  <Icon name="trash" size={16} color={colors.textDim} strokeWidth={2} />
                </Pressable>
              </View>
            );
          })}
        </ScrollView>
      )}
    </Dialog>
  );
}

const styles = StyleSheet.create({
  list: {
    maxHeight: 380,
  },
  listContent: {
    gap: spacing.xs,
    paddingRight: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
    overflow: 'hidden',
  },
  rowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 62,
    paddingLeft: spacing.sm,
    paddingRight: spacing.xs,
  },
  rowPressed: {
    backgroundColor: colors.surfaceRaised,
  },
  iconBox: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: colors.limeSurface,
  },
  text: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  meta: {
    fontFamily: fonts.bodyMedium,
    fontSize: 11,
    lineHeight: 15,
    color: colors.textMuted,
  },
  start: {
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(216, 251, 103, 0.24)',
    backgroundColor: colors.primary,
  },
  delete: {
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderLeftWidth: 1,
    borderLeftColor: colors.border,
  },
  empty: {
    paddingVertical: spacing.md,
  },
});
