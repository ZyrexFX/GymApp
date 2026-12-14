import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Icon } from '@/shared/ui/Icon';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatNumber } from '@/shared/i18n/format';
import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { TextField } from '@/shared/ui/TextField';
import { focusRing } from '@/shared/ui/styles';
import { useFoodSearch } from '../hooks/useFoodSearch';
import { bilingualAlternateName, bilingualName } from '../lib/food';
import type { SavedFood } from '../types';

/** Dialog pencarian makanan untuk formulir catat makan. */
export function FoodPickerDialog({
  visible,
  selectedId,
  onSelect,
  onClose,
}: {
  visible: boolean;
  selectedId?: string | null;
  onSelect: (food: SavedFood) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const { height } = useWindowDimensions();
  const { query, setQuery, foods, loading, error } = useFoodSearch();
  const maxScrollHeight = Math.max(260, Math.min(480, height - 320));

  return (
    <Dialog
      visible={visible}
      title={t('nutrition.diary.picker.title')}
      subtitle={t('nutrition.diary.picker.subtitle')}
      onClose={onClose}
      footer={
        <Button
          label={t('nutrition.diary.picker.manage')}
          variant="ghost"
          size="sm"
          icon={<Icon name="book-open" size={15} color={colors.textMuted} strokeWidth={2} />}
          onPress={() => {
            onClose();
            router.navigate('/nutrition/foods');
          }}
        />
      }
    >
      <TextField
        label={t('nutrition.diary.picker.searchLabel')}
        value={query}
        onChangeText={setQuery}
        placeholder={t('nutrition.diary.searchPlaceholder')}
        icon={<Icon name="search" size={18} color={colors.textDim} strokeWidth={2} />}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
      />

      {error ? (
        <InlineNotice tone="danger" body={t('errors.generic')} />
      ) : loading && foods.length === 0 ? (
        <AppText variant="small" tone="muted">
          {t('nutrition.diary.picker.searching')}
        </AppText>
      ) : foods.length === 0 ? (
        <View style={styles.empty}>
          <Icon name="food" size={24} color={colors.textDim} strokeWidth={2} />
          <AppText variant="small" tone="muted">
            {t('nutrition.diary.picker.noResults')}
          </AppText>
        </View>
      ) : (
        <ScrollView
          style={{ maxHeight: maxScrollHeight }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.results}
        >
          {foods.slice(0, 20).map((food) => (
            <FoodResult
              key={food.id}
              food={food}
              selected={food.id === selectedId}
              onPress={() => {
                onSelect(food);
                onClose();
              }}
            />
          ))}
        </ScrollView>
      )}
    </Dialog>
  );
}

function FoodResult({
  food,
  selected,
  onPress,
}: {
  food: SavedFood;
  selected: boolean;
  onPress: () => void;
}) {
  const { t, locale } = useI18n();
  const [focused, setFocused] = useState(false);
  const name = bilingualName(food, locale);
  const alternate = bilingualAlternateName(food, locale);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityState={{ selected }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.result,
        selected && styles.resultSelected,
        pressed && { backgroundColor: colors.surfaceRaised },
        focused ? focusRing : null,
      ]}
    >
      <View style={styles.resultText}>
        <AppText variant="smallStrong">{name}</AppText>
        {alternate ? (
          <AppText variant="tiny" numberOfLines={1}>
            {alternate}
          </AppText>
        ) : null}
        <AppText variant="tiny">
          {t('nutrition.diary.picker.resultMacros', {
            kcal: formatNumber(food.kcal, locale, { maximumFractionDigits: 0 }),
            protein: formatNumber(food.proteinG, locale, { maximumFractionDigits: 1 }),
            carbs: formatNumber(food.carbsG, locale, { maximumFractionDigits: 1 }),
            fat: formatNumber(food.fatG, locale, { maximumFractionDigits: 1 }),
          })}
        </AppText>
      </View>
      <Badge label={t(`nutrition.source.${food.source}`)} tone="neutral" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  results: {
    gap: spacing.xs,
    paddingBottom: 2,
  },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
  },
  resultSelected: {
    borderColor: colors.primary,
  },
  resultText: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.lg,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
  },
});
