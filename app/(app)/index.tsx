import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { estimateDailyExp } from '@/features/game/lib/dailyExp';
import { useGameSummary } from '@/features/game/hooks/useGameSummary';
import type { GameQuestKey } from '@/features/game/types';
import { ActivityHero, BaseExpCard } from '@/features/home/components/ActivityHero';
import { DailyQuestsCard } from '@/features/home/components/DailyQuestsCard';
import { NutritionTodayCard } from '@/features/home/components/NutritionTodayCard';
import { StrengthRankCard } from '@/features/home/components/StrengthRankCard';
import { sumDayTotals } from '@/features/nutrition/lib/diary';
import { useFoodDiary } from '@/features/nutrition/hooks/useFoodDiary';
import { useNutritionTarget } from '@/features/nutrition/hooks/useNutritionTarget';
import { useRank } from '@/features/rank/hooks/useRank';
import { useBodyWeight } from '@/features/training/hooks/useBodyWeight';
import { useCardioLogs } from '@/features/training/hooks/useCardioLogs';
import { useWorkoutSessions } from '@/features/training/hooks/useWorkoutSessions';
import { useAuth } from '@/shared/auth/AuthProvider';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatLongDate, toLocalDateString } from '@/shared/i18n/format';
import { useAnimatedNumber } from '@/shared/motion/useAnimatedNumber';
import { isSupabaseConfigured } from '@/shared/supabase/client';
import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Icon } from '@/shared/ui/Icon';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { PageHeader } from '@/shared/ui/PageHeader';
import { Screen, useResponsive } from '@/shared/ui/Screen';
import { SectionHeader } from '@/shared/ui/SectionHeader';

export default function HomeScreen() {
  const { t, locale } = useI18n();
  const { profile } = useAuth();
  const router = useRouter();
  const { isDesktop } = useResponsive();

  const game = useGameSummary();
  const rank = useRank();
  const workouts = useWorkoutSessions();
  const cardio = useCardioLogs();
  const weight = useBodyWeight();
  const timezone = profile?.timezone ?? 'UTC';
  const today = toLocalDateString(new Date(), timezone);
  const diary = useFoodDiary(today);
  const nutrition = useNutritionTarget();

  const name = profile?.display_name ?? profile?.username ?? t('home.greetingFallback');
  const totals = sumDayTotals(diary.entries);

  const daily = useMemo(() => {
    const todaySessions = workouts.sessions.filter((session) => session.localDate === today);
    const todayCardio = cardio.logs.filter((log) => log.localDate === today);
    const mealSlots = new Set(diary.entries.map((entry) => entry.mealSlot));

    return estimateDailyExp({
      sessionSetCounts: todaySessions.map(
        (session) => session.sets.filter((set) => set.completed).length,
      ),
      cardioMinutes: todayCardio.map((log) => log.minutes),
      foodEntryCount: diary.entries.length,
      foodMealSlots: mealSlots.size,
      completedQuests: game.summary?.completedQuests ?? 0,
    });
  }, [workouts.sessions, cardio.logs, diary.entries, game.summary?.completedQuests, today]);
  const shownDailyTotalExp = useAnimatedNumber(daily.totalExp);

  const todaySets = workouts.sessions
    .filter((session) => session.localDate === today)
    .reduce((total, session) => total + session.sets.filter((set) => set.completed).length, 0);
  const todayCardioMinutes = cardio.logs
    .filter((log) => log.localDate === today)
    .reduce((total, log) => total + log.minutes, 0);
  const todayMealSlots = new Set(diary.entries.map((entry) => entry.mealSlot)).size;
  const weighedToday = Boolean(weight.latest && weight.latest.local_date === today);

  const questProgress: Partial<Record<GameQuestKey, string>> = {
    activity_sets: t('home.quests.progressSets', { count: todaySets }),
    activity_cardio: t('home.quests.progressCardioAny', { minutes: todayCardioMinutes }),
    nutrition_meals: t('home.quests.progressMeals', { count: todayMealSlots }),
    light_weigh_in: t('home.quests.progressWeighIn', { count: weighedToday ? 1 : 0 }),
    light_cardio: t('home.quests.progressCardio', { minutes: todayCardioMinutes }),
  };

  return (
    <Screen>
      <PageHeader
        eyebrow={t('home.eyebrow')}
        title={t('home.greeting', { name })}
        subtitle={`${formatLongDate(new Date(), locale)} · ${t('home.subtitle')}`}
      />

      {!isSupabaseConfigured ? (
        <InlineNotice tone="warning" title={t('supabase.title')} body={t('supabase.body')} />
      ) : null}

      <ActivityHero summary={game.summary} daily={daily} isDesktop={isDesktop} />

      {!isDesktop ? <BaseExpCard daily={daily} /> : null}

      <View style={[styles.columns, isDesktop && styles.columnsDesktop]}>
        <View style={styles.mainColumn}>
          <DailyQuestsCard
            quests={game.summary?.quests ?? []}
            completedQuests={game.summary?.completedQuests ?? 0}
            progress={questProgress}
            loading={game.loading}
          />

          <NutritionTodayCard
            target={nutrition.target}
            totals={totals}
            hideCalories={nutrition.hideCalories}
            loading={nutrition.loading}
            onOpen={() => router.push('/nutrition')}
          />
        </View>

        <View style={[styles.sideColumn, isDesktop && styles.sideColumnDesktop]}>
          <StrengthRankCard
            snapshot={rank.snapshot}
            loading={rank.loading}
            onOpen={() => router.push('/rank')}
          />

          <Card style={styles.actionsCard}>
            <SectionHeader title={t('home.actions.title')} />
            <Button
              label={t('home.actions.logWorkout')}
              onPress={() => router.push('/training')}
              fullWidth
              icon={<Icon name="train" size={18} color={colors.onPrimary} strokeWidth={2.2} />}
            />
            <Button
              label={t('home.actions.logMeal')}
              variant="secondary"
              onPress={() => router.push('/nutrition')}
              fullWidth
              icon={<Icon name="food" size={18} color={colors.primary} strokeWidth={2.2} />}
            />
            <View style={styles.actionsHint}>
              <Icon name="zap" size={14} color={colors.gold} strokeWidth={2} />
              <AppText testID="home-actions-hint" variant="tiny">
                {t('home.actions.hint', { exp: shownDailyTotalExp })}
              </AppText>
            </View>
          </Card>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  columns: {
    gap: spacing.lg,
  },
  columnsDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  mainColumn: {
    flex: 1,
    minWidth: 0,
    gap: spacing.lg,
  },
  sideColumn: {
    width: '100%',
    gap: spacing.lg,
  },
  sideColumnDesktop: {
    width: 360,
    flexShrink: 0,
  },
  actionsCard: {
    gap: spacing.sm,
  },
  actionsHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    borderRadius: radii.sm,
  },
});
