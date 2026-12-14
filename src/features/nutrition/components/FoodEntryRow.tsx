import { useState } from 'react';
import { Icon } from '@/shared/ui/Icon';
import { Pressable, StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatNumber, formatTime } from '@/shared/i18n/format';
import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { focusRing } from '@/shared/ui/styles';
import { bilingualName } from '../lib/food';
import type { SavedFoodEntry } from '../types';

function IconButton({
  label,
  onPress,
  disabled,
  children,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  const [focused, setFocused] = useState(false);

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.iconButton,
        pressed && { backgroundColor: colors.surfaceRaised },
        focused ? focusRing : null,
        disabled && styles.disabled,
      ]}
    >
      {children}
    </Pressable>
  );
}

/** Satu baris makanan tercatat, dengan aksi ubah dan hapus. */
export function FoodEntryRow({
  entry,
  hideCalories,
  deleting,
  divider,
  onEdit,
  onDelete,
}: {
  entry: SavedFoodEntry;
  hideCalories: boolean;
  deleting: boolean;
  divider?: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { t, locale } = useI18n();
  const name = bilingualName(entry, locale);
  const meta = [
    t(`nutrition.diary.meals.${entry.mealSlot}`),
    formatTime(entry.recordedAt, locale),
    hideCalories
      ? null
      : t('nutrition.diary.mealKcal', {
          value: formatNumber(entry.kcal, locale, { maximumFractionDigits: 0 }),
        }),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={[styles.row, divider && styles.divider]}>
      <View style={styles.iconBox}>
        <Icon name="check" size={18} color={colors.primary} strokeWidth={2.6} />
      </View>

      <View style={styles.body}>
        <AppText variant="smallStrong" numberOfLines={1}>
          {name}
        </AppText>
        <AppText variant="tiny" numberOfLines={1}>
          {meta}
        </AppText>
      </View>

      <View style={styles.actions}>
        <IconButton
          label={`${t('nutrition.diary.entry.edit')}: ${name}`}
          onPress={onEdit}
          disabled={deleting}
        >
          <Icon name="edit" size={16} color={colors.textMuted} strokeWidth={2} />
        </IconButton>
        <IconButton
          label={`${t('nutrition.diary.entry.delete')}: ${name}`}
          onPress={onDelete}
          disabled={deleting}
        >
          <Icon name="trash" size={16} color={colors.dangerSoft} strokeWidth={2} />
        </IconButton>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.limeSurface,
  },
  body: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  actions: {
    flexDirection: 'row',
    gap: 2,
  },
  iconButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
  },
  disabled: {
    opacity: 0.5,
  },
});
