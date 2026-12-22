import { useState } from 'react';
import { Icon } from '@/shared/ui/Icon';
import { Pressable, StyleSheet, View } from 'react-native';
import type { ReactNode } from 'react';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatNumber } from '@/shared/i18n/format';
import { useAnimatedNumber } from '@/shared/motion/useAnimatedNumber';
import { colors, fonts, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Card } from '@/shared/ui/Card';
import { ProgressBar } from '@/shared/ui/ProgressBar';
import { focusRing } from '@/shared/ui/styles';
import { useResponsive } from '@/shared/ui/Screen';
import { macroRatio } from '../lib/diary';
import type { DayTotals, SavedNutritionTarget } from '../types';
import { CalorieRing } from './CalorieRing';

const MACRO_COLORS = {
  protein: colors.macroProtein,
  carbs: colors.macroCarbs,
  fat: colors.macroFat,
} as const;

/**
 * Kartu progres harian: cincin kalori, sisa target, dan tiga bar makro.
 * Kontrol tanggal dan tombol sembunyikan kalori duduk di header kartu.
 */
export function NutritionProgressCard({
  target,
  totals,
  hideCalories,
  savingPreference,
  onToggleHideCalories,
  dateControl,
}: {
  target: SavedNutritionTarget;
  totals: DayTotals;
  hideCalories: boolean;
  savingPreference: boolean;
  onToggleHideCalories: () => void;
  dateControl: ReactNode;
}) {
  const { t, locale } = useI18n();
  const { isDesktop } = useResponsive();
  const [focused, setFocused] = useState(false);

  const ratio = macroRatio(totals.kcal, target.caloriesKcal);
  const percent = Math.round(ratio * 100);
  const remaining = Math.round(target.caloriesKcal - totals.kcal);
  const hidden = hideCalories ? '•••' : null;
  const shownKcal = useAnimatedNumber(Math.round(totals.kcal));
  const shownTarget = useAnimatedNumber(target.caloriesKcal);
  const shownPercent = useAnimatedNumber(percent);
  const shownRemaining = useAnimatedNumber(remaining);

  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <AppText variant="h3">
          {isDesktop
            ? t('nutrition.diary.progress.titleDesktop')
            : t('nutrition.diary.progress.title')}
        </AppText>
        <View style={styles.headRight}>
          {dateControl}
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
              styles.eyeButton,
              pressed && { backgroundColor: colors.surfaceRaised },
              focused ? focusRing : null,
            ]}
          >
            {hideCalories ? (
              <Icon name="eye-off" size={17} color={colors.primarySoft} strokeWidth={2} />
            ) : (
              <Icon name="eye" size={17} color={colors.textMuted} strokeWidth={2} />
            )}
          </Pressable>
        </View>
      </View>

      <View style={styles.body}>
        <CalorieRing
          value={ratio}
          label={t('nutrition.diary.target.caloriesLabel')}
          size={isDesktop ? 112 : 96}
          testID="calorie-ring"
        />
        <View style={styles.bodyText}>
          {isDesktop ? (
            <AppText variant="tiny" style={styles.caloriesLabel} uppercase>
              {t('nutrition.diary.progress.caloriesLogged')}
            </AppText>
          ) : null}
          <View style={styles.valueRow}>
            <AppText testID="nutrition-progress-value" variant="numeric" numberOfLines={1}>
              {hidden ?? formatNumber(shownKcal, locale, { maximumFractionDigits: 0 })}
            </AppText>
            <AppText
              testID="nutrition-progress-target"
              variant="numeric"
              tone="muted"
              style={styles.valueTarget}
              numberOfLines={1}
            >
              {hideCalories
                ? `/ ${hidden} kcal`
                : t('nutrition.diary.target.ofCalories', {
                    target: formatNumber(shownTarget, locale),
                  })}
            </AppText>
          </View>
          {hideCalories ? (
            <AppText variant="tiny">{t('nutrition.diary.target.hiddenHint')}</AppText>
          ) : (
            <AppText testID="nutrition-progress-remaining" variant="smallStrong" tone="primary">
              {remaining >= 0
                ? t('nutrition.diary.progress.remaining', {
                    percent: shownPercent,
                    value: formatNumber(Math.max(0, shownRemaining), locale, {
                      maximumFractionDigits: 0,
                    }),
                  })
                : t('nutrition.diary.progress.over', {
                    percent: shownPercent,
                    value: formatNumber(Math.max(0, -shownRemaining), locale, {
                      maximumFractionDigits: 0,
                    }),
                  })}
            </AppText>
          )}
        </View>
      </View>

      <View style={styles.macros}>
        <MacroBar
          label={t('nutrition.diary.target.protein')}
          value={totals.proteinG}
          target={target.proteinG}
          color={MACRO_COLORS.protein}
          locale={locale}
          testID="macro-protein"
        />
        <MacroBar
          label={t('nutrition.diary.target.carbs')}
          value={totals.carbsG}
          target={target.carbsG}
          color={MACRO_COLORS.carbs}
          locale={locale}
          testID="macro-carbs"
        />
        <MacroBar
          label={t('nutrition.diary.target.fat')}
          value={totals.fatG}
          target={target.fatG}
          color={MACRO_COLORS.fat}
          locale={locale}
          testID="macro-fat"
        />
      </View>

      <View style={styles.meta}>
        <AppText variant="tiny">
          {t(`nutrition.diary.target.goals.${target.goal}`)} ·{' '}
          {t(`nutrition.diary.target.activity.${target.activityLevel}`)}
        </AppText>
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

      <AppText variant="tiny" style={styles.note}>
        {t('nutrition.diary.disclaimer')}
      </AppText>
    </Card>
  );
}

function MacroBar({
  label,
  value,
  target,
  color,
  locale,
  testID,
}: {
  label: string;
  value: number;
  target: number;
  color: string;
  locale: 'en' | 'id';
  testID?: string;
}) {
  const { t } = useI18n();
  const shownValue = useAnimatedNumber(Math.round(value));
  const shownTarget = useAnimatedNumber(target);

  return (
    <View style={styles.macro}>
      <AppText variant="tiny" style={[styles.macroLabel, { color }]} numberOfLines={1}>
        {label}
      </AppText>
      <AppText testID={testID} variant="smallStrong" numberOfLines={1}>
        {t('nutrition.diary.target.macroValue', {
          value: formatNumber(shownValue, locale),
          target: formatNumber(shownTarget, locale),
        })}
      </AppText>
      <ProgressBar
        value={macroRatio(value, target)}
        color={color}
        height={6}
        trackColor={colors.surfaceRaised}
        label={label}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  headRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  eyeButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
  },
  body: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  bodyText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  caloriesLabel: {
    color: colors.textMuted,
    letterSpacing: 1.2,
    marginBottom: 2,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 6,
  },
  valueTarget: {
    fontSize: 22,
    lineHeight: 28,
    paddingBottom: 2,
  },
  macros: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  macro: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  macroLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    lineHeight: 16,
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
    color: colors.textDim,
  },
});
