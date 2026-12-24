import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, fonts, radii } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Pressable } from '@/shared/ui/Pressable';
import { setTypeLabelKey } from '../lib/workoutDraft';
import { normalizeSetType, SET_TYPES, type SetType } from '../types';

const TONES: Record<SetType, { accent: string; surface: string }> = {
  warmup: { accent: colors.warning, surface: colors.warningSurface },
  working: { accent: colors.primary, surface: colors.limeSurface },
  failure: { accent: colors.dangerSoft, surface: colors.dangerSurface },
};

/** Pilihan jenis set: pemanasan, kerja, atau sampai gagal. */
export function SetTypeSelector({
  value,
  onChange,
  testIDPrefix,
}: {
  value?: SetType;
  onChange: (setType: SetType) => void;
  testIDPrefix?: string;
}) {
  const { t } = useI18n();
  const current = normalizeSetType(value);

  return (
    <View
      style={styles.row}
      accessibilityRole="radiogroup"
      accessibilityLabel={t('training.setTypeLabel')}
    >
      {SET_TYPES.map((setType) => {
        const active = current === setType;
        const tone = TONES[setType];
        const label = t(setTypeLabelKey(setType));
        return (
          <Pressable
            key={setType}
            onPress={() => onChange(setType)}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            accessibilityLabel={label}
            testID={testIDPrefix ? `${testIDPrefix}-${setType}` : undefined}
            style={({ pressed }) => [
              styles.chip,
              active && { borderColor: tone.accent, backgroundColor: tone.surface },
              pressed && !active && styles.chipPressed,
            ]}
          >
            <View style={[styles.dot, { backgroundColor: tone.accent }]} />
            <AppText style={[styles.label, active && { color: tone.accent }]} numberOfLines={1}>
              {label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 5,
  },
  chip: {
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
  chipPressed: {
    backgroundColor: colors.surfaceRaised,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: radii.pill,
  },
  label: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    lineHeight: 13,
    color: colors.textMuted,
  },
});
