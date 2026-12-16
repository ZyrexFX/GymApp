import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { GameQuestKey } from '@/features/game/types';
import { levelProgress } from '@/features/game/lib/gameSummary';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatClock, formatDate, formatNumber, formatWeight } from '@/shared/i18n/format';
import { colors, fonts, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { EmptyState } from '@/shared/ui/EmptyState';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { LoadingScreen } from '@/shared/ui/LoadingScreen';
import { PageHeader } from '@/shared/ui/PageHeader';
import { ProgressBar } from '@/shared/ui/ProgressBar';
import { Screen, useResponsive } from '@/shared/ui/Screen';
import { SectionHeader } from '@/shared/ui/SectionHeader';
import { getWorkout } from '../lib/workoutApi';
import { readWorkoutSummary, type WorkoutSessionSummary } from '../lib/workoutSummary';

const QUEST_ICONS: Record<GameQuestKey, IconName> = {
  activity_sets: 'train',
  activity_cardio: 'run',
  nutrition_meals: 'food',
  light_weigh_in: 'weight',
  light_cardio: 'run',
};

type BasicStats = {
  exerciseCount: number;
  setCount: number;
  completedCount: number;
  volumeKg: number;
  name: string;
  localDate: string;
  durationSeconds?: number;
};

function statsFromSummary(summary: WorkoutSessionSummary): BasicStats {
  return {
    exerciseCount: summary.exerciseCount,
    setCount: summary.setCount,
    completedCount: summary.completedCount,
    volumeKg: summary.volumeKg,
    name: summary.name,
    localDate: summary.localDate,
    durationSeconds: summary.durationSeconds,
  };
}

export function WorkoutSummaryScreen({ workoutId }: { workoutId: string }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { isDesktop } = useResponsive();

  const [summary, setSummary] = useState<WorkoutSessionSummary | null>(null);
  const [fallback, setFallback] = useState<BasicStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;

    void (async () => {
      let stored: WorkoutSessionSummary | null = null;
      try {
        stored = await readWorkoutSummary(workoutId);
      } catch {
        stored = null;
      }

      if (!active) return;

      if (stored) {
        setSummary(stored);
        setLoading(false);
        return;
      }

      const result = await getWorkout(workoutId);
      if (!active) return;

      if (result.error || !result.workout) {
        setNotFound(true);
        setLoading(false);
        return;
      }

      const workout = result.workout;
      setFallback({
        exerciseCount: new Set(workout.sets.map((set) => set.exerciseId)).size,
        setCount: workout.sets.length,
        completedCount: workout.sets.filter((set) => set.completed).length,
        volumeKg:
          Math.round(
            workout.sets.reduce((total, set) => total + set.weightKg * set.reps, 0) * 10,
          ) / 10,
        name: workout.name,
        localDate: workout.localDate,
      });
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [workoutId]);

  if (loading) return <LoadingScreen message={t('training.summary.loading')} />;

  if (notFound || (!summary && !fallback)) {
    return (
      <Screen>
        <EmptyState
          icon={<Icon name="alert-circle" size={26} color={colors.warning} strokeWidth={2} />}
          title={t('training.summary.notFoundTitle')}
          body={t('training.summary.notFoundBody')}
          actionLabel={t('training.backToTraining')}
          onAction={() => router.replace('/training')}
        />
      </Screen>
    );
  }

  const stats = summary ? statsFromSummary(summary) : fallback!;
  const progress = summary ? levelProgress(summary.totalExp, summary.level) : null;

  return (
    <Screen>
      <PageHeader
        eyebrow={t('training.summary.eyebrow')}
        title={t('training.summary.title')}
        subtitle={t('training.summary.subtitle', {
          name: stats.name,
          sets: formatNumber(stats.setCount, locale),
          volume: formatWeight(stats.volumeKg, locale),
        })}
      />

      <View style={[styles.columns, isDesktop && styles.columnsDesktop]}>
        <View style={styles.mainColumn}>
          {summary ? (
            <>
              <Card tone="accent" padding="lg" style={styles.rewardCard}>
                <View style={styles.rewardHead}>
                  <View style={styles.proteinIcon}>
                    <Icon name="coins" size={26} color={colors.gold} strokeWidth={1.9} />
                  </View>
                  <View style={styles.rewardText}>
                    <AppText style={styles.rewardValue}>
                      {t('training.summary.proteinGain', {
                        amount: formatNumber(summary.proteinEarned, locale),
                      })}
                    </AppText>
                    <AppText variant="small" tone="muted">
                      {t('training.summary.proteinBody')}
                    </AppText>
                  </View>
                </View>
                <View style={styles.balanceRow}>
                  <AppText variant="eyebrow">{t('training.summary.proteinBalance')}</AppText>
                  <AppText style={styles.balanceValue}>
                    {t('training.summary.balanceArrow', {
                      before: formatNumber(summary.proteinBefore, locale),
                      after: formatNumber(summary.proteinAfter, locale),
                    })}
                  </AppText>
                </View>
              </Card>

              <Card style={styles.levelCard}>
                <View style={styles.levelHead}>
                  <AppText variant="h2">
                    {t('training.summary.level', {
                      level: formatNumber(summary.level, locale),
                    })}
                  </AppText>
                  <View style={styles.expChip}>
                    <AppText style={styles.expChipText}>
                      {t('training.summary.expGain', {
                        exp: formatNumber(summary.expEarned, locale),
                      })}
                    </AppText>
                  </View>
                </View>

                {progress ? (
                  <>
                    <ProgressBar
                      value={progress.ratio}
                      height={10}
                      label={t('training.summary.expLabel')}
                    />
                    <View style={styles.progressRow}>
                      <AppText style={styles.progressText}>
                        {t('training.summary.expProgress', {
                          current: formatNumber(progress.currentExp, locale),
                          total: formatNumber(progress.spanExp, locale),
                        })}
                      </AppText>
                      <AppText variant="small" tone="muted">
                        {t('training.summary.expRemaining', {
                          exp: formatNumber(progress.remainingExp, locale),
                        })}
                      </AppText>
                    </View>
                  </>
                ) : null}

                <View style={styles.streakRow}>
                  <Icon name="flame" size={16} color={colors.gold} strokeWidth={2} />
                  <AppText variant="smallStrong" tone="primary">
                    {t('training.summary.streak', {
                      days: formatNumber(summary.streak, locale),
                    })}
                  </AppText>
                  {summary.leveledUp ? (
                    <Badge label={t('training.summary.levelUp')} tone="primary" />
                  ) : null}
                </View>
              </Card>
            </>
          ) : (
            <InlineNotice
              tone="warning"
              title={t('training.summary.fallbackTitle')}
              body={t('training.summary.fallbackBody')}
            />
          )}

          <Card style={styles.statsCard}>
            <SectionHeader title={t('training.summary.statsTitle')} />
            <View style={styles.statsRow}>
              <Stat
                value={formatNumber(stats.exerciseCount, locale)}
                label={t('training.summary.exercises')}
              />
              <Stat
                value={formatNumber(stats.completedCount, locale)}
                label={t('training.summary.setsDone')}
              />
              <Stat
                value={formatNumber(stats.volumeKg, locale, { maximumFractionDigits: 1 })}
                label={t('training.summary.volume')}
              />
              {stats.durationSeconds && stats.durationSeconds > 0 ? (
                <Stat
                  value={formatClock(stats.durationSeconds)}
                  label={t('training.summary.duration')}
                />
              ) : null}
            </View>
            <AppText variant="tiny" tone="dim">
              {formatDate(stats.localDate, locale, {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </AppText>
          </Card>
        </View>

        <View style={[styles.sideColumn, isDesktop && styles.sideColumnDesktop]}>
          {summary && summary.questTotal > 0 ? (
            <Card style={styles.questsCard}>
              <View style={styles.questsHead}>
                <View style={styles.questsIcon}>
                  <Icon name="check-circle" size={20} color={colors.primary} strokeWidth={2} />
                </View>
                <View style={styles.questsText}>
                  <AppText variant="smallStrong">
                    {t('training.summary.questsTitle')}
                  </AppText>
                  <AppText variant="tiny">
                    {t('training.summary.questsProgress', {
                      done: summary.questsCompleted,
                      total: summary.questTotal,
                    })}
                  </AppText>
                </View>
              </View>

              <View style={styles.questList}>
                {summary.quests.map((quest) => (
                  <View key={`${quest.category}-${quest.key}`} style={styles.questRow}>
                    <View
                      style={[styles.questIcon, quest.completed && styles.questIconDone]}
                    >
                      <Icon
                        name={QUEST_ICONS[quest.key]}
                        size={15}
                        color={quest.completed ? colors.primary : colors.textDim}
                        strokeWidth={2}
                      />
                    </View>
                    <AppText
                      variant="small"
                      tone={quest.completed ? 'default' : 'muted'}
                      style={styles.questName}
                      numberOfLines={1}
                    >
                      {t(`home.quests.names.${quest.key}`)}
                    </AppText>
                    <Icon
                      name={quest.completed ? 'check' : 'circle'}
                      size={16}
                      color={quest.completed ? colors.primary : colors.textDim}
                      strokeWidth={2.2}
                    />
                  </View>
                ))}
              </View>
            </Card>
          ) : null}

          {summary && summary.personalBests.length > 0 ? (
            <Card style={styles.pbCard}>
              <SectionHeader title={t('training.summary.pbTitle')} />
              <View style={styles.pbList}>
                {summary.personalBests.map((best) => (
                  <View key={best.lift} style={styles.pbRow}>
                    <View style={styles.pbIcon}>
                      <Icon name="star" size={18} color={colors.primary} strokeWidth={2} />
                    </View>
                    <View style={styles.pbText}>
                      <AppText variant="smallStrong">
                        {t('training.summary.pbLift', {
                          lift: t(`home.rank.lifts.${best.lift}`),
                        })}
                      </AppText>
                      <AppText variant="tiny">
                        {t('training.summary.pbDetail', {
                          e1rm: formatWeight(best.e1rmKg, locale),
                          tier: best.tier,
                        })}
                      </AppText>
                    </View>
                    <Badge label={best.tier} tone="primary" />
                  </View>
                ))}
              </View>
            </Card>
          ) : null}

          <Card tone="sunken" padding="md" style={styles.noticeCard}>
            <Icon name="info" size={16} color={colors.textDim} strokeWidth={2} />
            <AppText variant="tiny" style={styles.noticeText}>
              {t('training.summary.notice')}
            </AppText>
          </Card>

          <Button
            label={t('training.summary.viewRank')}
            onPress={() => router.push('/rank')}
            fullWidth
            icon={<Icon name="rank" size={18} color={colors.onPrimary} strokeWidth={2.2} />}
          />
          <Button
            label={t('training.backToTraining')}
            variant="secondary"
            onPress={() => router.replace('/training')}
            fullWidth
          />
        </View>
      </View>
    </Screen>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <AppText style={styles.statValue} numberOfLines={1}>
        {value}
      </AppText>
      <AppText variant="tiny" tone="muted">
        {label}
      </AppText>
    </View>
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
    gap: spacing.md,
  },
  sideColumnDesktop: {
    width: 380,
    flexShrink: 0,
  },
  rewardCard: {
    gap: spacing.md,
  },
  rewardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  proteinIcon: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    backgroundColor: colors.goldSurface,
    borderWidth: 1,
    borderColor: 'rgba(255, 209, 135, 0.28)',
  },
  rewardText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  rewardValue: {
    fontFamily: fonts.display,
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: -1,
    color: colors.gold,
    fontVariant: ['tabular-nums'],
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 209, 135, 0.2)',
  },
  balanceValue: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    lineHeight: 18,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  levelCard: {
    gap: spacing.sm,
  },
  levelHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  expChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.limeSurface,
    borderWidth: 1,
    borderColor: 'rgba(216, 251, 103, 0.28)',
  },
  expChipText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    lineHeight: 16,
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  progressText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    lineHeight: 18,
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  streakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: spacing.xs,
  },
  statsCard: {
    gap: spacing.sm,
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  stat: {
    flexGrow: 1,
    flexBasis: 110,
    minWidth: 0,
    gap: 2,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceSunken,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statValue: {
    fontFamily: fonts.display,
    fontSize: 24,
    lineHeight: 28,
    letterSpacing: -0.6,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  questsCard: {
    gap: spacing.sm,
  },
  questsHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  questsIcon: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
    backgroundColor: colors.limeSurface,
  },
  questsText: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  questList: {
    gap: 4,
  },
  questRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceSunken,
  },
  questIcon: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: colors.surface,
  },
  questIconDone: {
    backgroundColor: colors.limeSurface,
  },
  questName: {
    flex: 1,
    minWidth: 0,
  },
  pbCard: {
    gap: spacing.sm,
  },
  pbList: {
    gap: spacing.xs,
  },
  pbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  pbIcon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: colors.limeSurface,
  },
  pbText: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  noticeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  noticeText: {
    flex: 1,
    minWidth: 0,
  },
});
