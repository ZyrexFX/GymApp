import { useState } from 'react';
import { Icon } from '@/shared/ui/Icon';
import { Pressable, StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatNumber } from '@/shared/i18n/format';
import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { focusRing } from '@/shared/ui/styles';
import { bilingualAlternateName, bilingualName } from '../lib/food';
import type { SavedFoodEntry } from '../types';

function entryServingLabel(entry: SavedFoodEntry, locale: 'en' | 'id'): string | null {
  const primary = locale === 'id' ? entry.servingLabelId : entry.servingLabelEn;
  const fallback = locale === 'id' ? entry.servingLabelEn : entry.servingLabelId;
  return primary?.trim() || fallback?.trim() || null;
}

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
        pressed && { backgroundColor: colors.surfaceSunken },
        focused ? focusRing : null,
        disabled && styles.disabled,
      ]}
    >
      {children}
    </Pressable>
  );
}

export function FoodEntryRow({
  entry,
  hideCalories,
  deleting,
  onEdit,
  onDelete,
}: {
  entry: SavedFoodEntry;
  hideCalories: boolean;
  deleting: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { t, locale } = useI18n();
  const name = bilingualName(entry, locale);
  const alternate = bilingualAlternateName(entry, locale);
  const serving = entryServingLabel(entry, locale);
  const grams = t('nutrition.diary.entry.grams', {
    value: formatNumber(entry.quantityG, locale, { maximumFractionDigits: 1 }),
  });

  return (
    <View style={styles.row}>
      <View style={styles.body}>
        <View style={styles.nameRow}>
          <AppText variant="smallStrong">{name}</AppText>
          {serving ? (
            <AppText variant="tiny" style={styles.serving}>
              {t('nutrition.diary.entry.serving', { label: serving, grams })}
            </AppText>
          ) : (
            <AppText variant="tiny" style={styles.serving}>
              {grams}
            </AppText>
          )}
        </View>
        {alternate ? (
          <AppText variant="tiny" numberOfLines={1}>
            {alternate}
          </AppText>
        ) : null}
        <View style={styles.macros}>
          {!hideCalories ? (
            <AppText variant="tiny" style={styles.kcal}>
              {t('nutrition.diary.mealKcal', {
                value: formatNumber(entry.kcal, locale, { maximumFractionDigits: 0 }),
              })}
            </AppText>
          ) : null}
          <AppText variant="tiny">
            {t('nutrition.diary.entry.macros', {
              protein: formatNumber(entry.proteinG, locale, { maximumFractionDigits: 1 }),
              carbs: formatNumber(entry.carbsG, locale, { maximumFractionDigits: 1 }),
              fat: formatNumber(entry.fatG, locale, { maximumFractionDigits: 1 }),
            })}
          </AppText>
        </View>
      </View>

      <View style={styles.actions}>
        <IconButton label={t('nutrition.diary.entry.edit')} onPress={onEdit} disabled={deleting}>
          <Icon name="edit" size={16} color={colors.textMuted} strokeWidth={2} />
        </IconButton>
        <IconButton
          label={t('nutrition.diary.entry.delete')}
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
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  body: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 6,
  },
  serving: {
    color: colors.textMuted,
  },
  macros: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 2,
  },
  kcal: {
    color: colors.primarySoft,
  },
  actions: {
    flexDirection: 'row',
    gap: 2,
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
  },
  disabled: {
    opacity: 0.5,
  },
});
