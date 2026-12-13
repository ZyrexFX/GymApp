import { useState } from 'react';
import { Icon } from '@/shared/ui/Icon';
import { Pressable, StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatNumber } from '@/shared/i18n/format';
import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Badge } from '@/shared/ui/Badge';
import { Card } from '@/shared/ui/Card';
import { ProgressBar } from '@/shared/ui/ProgressBar';
import { focusRing } from '@/shared/ui/styles';
import { macroRatio } from '../lib/diary';
import type { DayTotals, SavedNutritionTarget } from '../types';

const MACRO_COLORS = {
  protein: colors.primary,
  carbs: colors.warning,
  fat: colors.accent,
} as const;

export function TargetCard({
  target,
  totals,
  hideCalories,
  savingPreference,
  onToggleHideCalories,
}: {
  target: SavedNutritionTarget;
  totals: DayTotals;
  hideCalories: boolean;
  savingPreference: boolean;
  onToggleHideCalories: () => void;
}) {
  const { t, locale } = useI18n();
  const [focused, setFocused] = useState(false);

  const remaining = Math.max(0, target.caloriesKcal - totals.kcal);
  const hidden = hideCalories ? '•••' : null;

  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <View style={styles.titleWrap}>
          <AppText variant="eyebrow">{t('nutrition.diary.target.title')}</AppText>
          <View style={styles.goalRow}>
            <Badge
              label={t(`nutrition.diary.target.goals.${target.goal}`)}
              tone={
                target.goal === 'cutting'
                  ? 'warning'
                  : target.goal === 'bulking'
                    ? 'accent'
                    : 'primary'
              }
            />
            <AppText variant="tiny">
              {t(`nutrition.diary.target.activity.${target.activityLevel}`)}
            </AppText>
          </View>
        </View>

        <Pressable
          onPress={onToggleHideCalories}
          disabled={savingPreference}
          accessibilityRole="switch"
          accessibilityState={{ checked: hideCalories, disabled: savingPreference }}
          accessibilityLabel={
            hideCalories
              ? t('nutrition.diary.target.showCalories')
              : t('nutrition.diary.target.hideCalories')
          }
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={({ pressed }) => [
            styles.toggle,
            hideCalories && styles.toggleActive,
            pressed && { backgroundColor: colors.surfaceRaised },
            focused ? focusRing : null,
          ]}
        >
          {hideCalories ? (
            <Icon name="eye-off" size={17} color={colors.primarySoft} strokeWidth={2} />
          ) : (
            <Icon name="eye" size={17} color={colors.textMuted} strokeWidth={2} />
          )}
          <AppText variant="tiny" style={styles.toggleText}>
            {hideCalories
              ? t('nutrition.diary.target.caloriesHidden')
              : t('nutrition.diary.target.caloriesVisible')}
          </AppText>
        </Pressable>
      </View>

      <View style={styles.calorieBlock}>
        <View style={styles.calorieRow}>
          <Icon name="flame" size={22} color={colors.primary} strokeWidth={2.2} />
          <AppText variant="numeric">
            {hidden ?? formatNumber(totals.kcal, locale, { maximumFractionDigits: 0 })}
          </AppText>
          <AppText variant="small" tone="muted" style={styles.calorieTarget}>
            {hideCalories
              ? `/ ${hidden} kcal`
              : t('nutrition.diary.target.ofCalories', {
                  target: formatNumber(target.caloriesKcal, locale),
                })}
          </AppText>
        </View>
        {!hideCalories ? (
          <AppText variant="tiny">
            {t('nutrition.diary.target.remaining', {
              value: formatNumber(remaining, locale, { maximumFractionDigits: 0 }),
            })}
          </AppText>
        ) : null}
      </View>

      {!hideCalories ? (
        <ProgressBar
          value={macroRatio(totals.kcal, target.caloriesKcal)}
          label={t('nutrition.diary.target.caloriesLabel')}
          height={10}
        />
      ) : (
        <AppText variant="tiny">{t('nutrition.diary.target.hiddenHint')}</AppText>
      )}

      <View style={styles.macros}>
        <MacroBar
          label={t('nutrition.diary.target.protein')}
          value={totals.proteinG}
          target={target.proteinG}
          color={MACRO_COLORS.protein}
          locale={locale}
        />
        <MacroBar
          label={t('nutrition.diary.target.carbs')}
          value={totals.carbsG}
          target={target.carbsG}
          color={MACRO_COLORS.carbs}
          locale={locale}
        />
        <MacroBar
          label={t('nutrition.diary.target.fat')}
          value={totals.fatG}
          target={target.fatG}
          color={MACRO_COLORS.fat}
          locale={locale}
        />
      </View>

      <View style={styles.meta}>
        <AppText variant="tiny">
          {t('nutrition.diary.target.bmr', {
            value: formatNumber(target.bmrKcal, locale),
          })}
        </AppText>
        <AppText variant="tiny">
          {t('nutrition.diary.target.tdee', {
            value: formatNumber(target.tdeeKcal, locale),
          })}
        </AppText>
        <AppText variant="tiny">
          {t('nutrition.diary.target.weight', {
            value: formatNumber(target.weightKg, locale, { maximumFractionDigits: 1 }),
          })}
        </AppText>
      </View>

      {target.clampedToBmr ? (
        <AppText variant="tiny" style={styles.note}>
          {t('nutrition.diary.target.clamped')}
        </AppText>
      ) : null}
      {target.bmi >= 30 ? (
        <AppText variant="tiny" style={styles.note}>
          {t('nutrition.diary.target.bmiProtein', {
            bmi: formatNumber(target.bmi, locale, { maximumFractionDigits: 1 }),
            weight: formatNumber(target.proteinReferenceKg, locale, {
              maximumFractionDigits: 1,
            }),
          })}
        </AppText>
      ) : null}
    </Card>
  );
}

function MacroBar({
  label,
  value,
  target,
  color,
  locale,
}: {
  label: string;
  value: number;
  target: number;
  color: string;
  locale: 'en' | 'id';
}) {
  const { t } = useI18n();

  return (
    <View style={styles.macro}>
      <View style={styles.macroHead}>
        <AppText variant="tiny" style={styles.macroLabel}>
          {label}
        </AppText>
        <AppText variant="tiny">
          {t('nutrition.diary.target.macroValue', {
            value: formatNumber(Math.round(value), locale),
            target: formatNumber(target, locale),
          })}
        </AppText>
      </View>
      <ProgressBar value={macroRatio(value, target)} color={color} height={7} label={label} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  titleWrap: {
    gap: 6,
    flexShrink: 1,
  },
  goalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
  },
  toggleActive: {
    borderColor: 'rgba(249, 115, 22, 0.4)',
  },
  toggleText: {
    fontSize: 11,
  },
  calorieBlock: {
    gap: 2,
  },
  calorieRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    gap: 8,
  },
  calorieTarget: {
    paddingBottom: 5,
  },
  macros: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  macro: {
    flexGrow: 1,
    flexBasis: 180,
    gap: 6,
    minWidth: 0,
  },
  macroHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  macroLabel: {
    color: colors.text,
  },
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  note: {
    color: colors.textMuted,
  },
});
