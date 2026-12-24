import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { RankTier } from '@/contracts';
import { createPost, isContentBlocked } from '@/features/feed/lib/feedApi';
import { levelProgress } from '@/features/game/lib/gameSummary';
import type { GameQuestKey } from '@/features/game/types';
import { HeroBel } from '@/features/home/components/HeroBel';
import { tierPalette } from '@/features/rank/lib/rankPresentation';
import { useAuth } from '@/shared/auth/AuthProvider';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatDate, formatNumber, formatWeight } from '@/shared/i18n/format';
import { removePostPhoto, uploadPreparedPostPhoto } from '@/shared/lib/image';
import { useReduceMotion } from '@/shared/motion/ReduceMotionProvider';
import { supabase } from '@/shared/supabase/client';
import { colors, fonts, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { EmptyState } from '@/shared/ui/EmptyState';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { LoadingScreen } from '@/shared/ui/LoadingScreen';
import { ProgressBar } from '@/shared/ui/ProgressBar';
import { Screen, useResponsive } from '@/shared/ui/Screen';
import { getWorkout } from '../lib/workoutApi';
import { presetFromExercises } from '../lib/workoutPresets';
import { readWorkoutSummary, type WorkoutSessionSummary } from '../lib/workoutSummary';
import { useWorkoutPresets } from '../hooks/useWorkoutPresets';
import { SavePresetPromptDialog } from './SavePresetPromptDialog';
import { ShareWorkoutPromptDialog, type WorkoutShareInput } from './ShareWorkoutPromptDialog';

const QUEST_ICONS: Record<GameQuestKey, IconName> = {
  activity_sets: 'train',
  activity_cardio: 'run',
  nutrition_meals: 'food',
  light_weigh_in: 'weight',
  light_cardio: 'run',
};

const RANK_ICONS: Record<RankTier, IconName> = {
  Unranked: 'rank-unranked',
  Iron: 'rank-iron',
  Bronze: 'rank-bronze',
  Silver: 'rank-silver',
  Gold: 'rank-gold',
  Platinum: 'rank-platinum',
  Diamond: 'rank-diamond',
  Elite: 'rank-elite',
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
  const { reduceMotion } = useReduceMotion();
  const { session } = useAuth();
  const presets = useWorkoutPresets();
  const userId = session?.user.id ?? null;

  const [summary, setSummary] = useState<WorkoutSessionSummary | null>(null);
  const [fallback, setFallback] = useState<BasicStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [routinePromptOpen, setRoutinePromptOpen] = useState(false);
  const [routineSaving, setRoutineSaving] = useState(false);
  const [routineError, setRoutineError] = useState<string | null>(null);
  const [routineSaved, setRoutineSaved] = useState(false);

  const [shareOpen, setShareOpen] = useState(false);
  const [shareSaving, setShareSaving] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [shareSuccess, setShareSuccess] = useState(false);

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
          Math.round(workout.sets.reduce((total, set) => total + set.weightKg * set.reps, 0) * 10) /
          10,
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
  const durationMinutes =
    stats.durationSeconds && stats.durationSeconds > 0
      ? Math.max(1, Math.round(stats.durationSeconds / 60))
      : null;
  const meta =
    durationMinutes !== null
      ? t('training.summary.metaLine', {
          name: stats.name,
          duration: t('training.summary.durationMinutes', {
            minutes: formatNumber(durationMinutes, locale),
          }),
        })
      : t('training.summary.fallbackMeta', {
          name: stats.name,
          sets: formatNumber(stats.setCount, locale),
          volume: formatWeight(stats.volumeKg, locale),
        });
  const canSaveRoutine = summary?.origin === 'fresh' && Boolean(summary.routineExercises?.length);
  const recordCount = summary?.personalBests.length ?? 0;
  const belSize = isDesktop ? 176 : 148;

  function openShare() {
    if (shareSaving) return;
    setShareError(null);
    setShareOpen(true);
  }

  async function shareFinishedWorkout(input: WorkoutShareInput) {
    if (shareSaving) return;
    if (!supabase || !userId) {
      setShareError(t('training.finishShare.error'));
      return;
    }

    setShareSaving(true);
    setShareError(null);

    let photoPath: string | null = null;
    if (input.photo) {
      try {
        photoPath = await uploadPreparedPostPhoto(supabase, userId, input.photo);
      } catch {
        setShareSaving(false);
        setShareError(t('social.feed.composer.photoUploadError'));
        return;
      }
    }

    const result = await createPost({
      caption: input.caption,
      visibility: input.visibility,
      photoPath,
      workoutSessionId: summary?.workoutId ?? workoutId,
    });

    if (result.error) {
      if (photoPath) {
        await removePostPhoto(supabase, photoPath).catch(() => undefined);
      }
      setShareSaving(false);
      setShareError(
        isContentBlocked(result.error)
          ? t('social.feed.contentBlocked')
          : t('training.finishShare.error'),
      );
      return;
    }

    setShareSaving(false);
    setShareOpen(false);
    setShareSuccess(true);
  }

  async function saveFinishedRoutine(name: string) {
    const exercises = summary?.routineExercises;
    if (!exercises || exercises.length === 0 || routineSaving) return;
    setRoutineSaving(true);
    setRoutineError(null);
    const preset = presetFromExercises(exercises, name);
    const result = await presets.save(preset);
    setRoutineSaving(false);

    if (result.error) {
      setRoutineError(t('training.routine.error'));
      return;
    }

    setRoutinePromptOpen(false);
    setRoutineSaved(true);
  }

  return (
    <>
      <Screen>
        <View style={styles.container}>
          <View style={styles.hero}>
            <View style={styles.syncPill}>
              <Icon name="check-circle" size={14} color={colors.primary} strokeWidth={2.2} />
              <AppText variant="tiny" tone="primary">
                {t('training.summary.synced')}
              </AppText>
            </View>

            <View style={[styles.belStage, { width: belSize, height: belSize }]}>
              <View style={styles.belGlow} />
              <HeroBel
                greeting={false}
                pose="cheer"
                width={belSize}
                height={belSize}
                reduceMotion={reduceMotion}
              />
              <View style={styles.sparkleLeft}>
                <Icon name="star" size={16} color={colors.primary} strokeWidth={2} />
              </View>
              <View style={styles.sparkleRight}>
                <Icon name="zap" size={14} color={colors.gold} strokeWidth={2} />
              </View>
            </View>

            <AppText variant="display" align="center">
              {t('training.summary.title')}
            </AppText>
            <AppText variant="small" tone="muted" align="center">
              {meta}
            </AppText>
          </View>

          <View style={styles.statGrid}>
            <StatTile
              icon="train"
              value={formatNumber(stats.setCount, locale)}
              label={t('training.summary.statSets')}
            />
            <StatTile
              icon="weight"
              value={formatNumber(stats.volumeKg, locale, { maximumFractionDigits: 1 })}
              label={t('training.summary.statVolume')}
            />
            <StatTile
              icon="trophy"
              value={formatNumber(recordCount, locale)}
              label={t('training.summary.statRecords')}
            />
          </View>

          {summary ? (
            <>
              {summary.rankUp ? (
                <View style={styles.rankUpCard}>
                  <View style={styles.rankUpIcon}>
                    <Icon
                      name={RANK_ICONS[summary.rankUp.toTier]}
                      size={54}
                      color={tierPalette(summary.rankUp.toTier).accent}
                    />
                  </View>
                  <View style={styles.rankUpText}>
                    <AppText variant="eyebrow" style={styles.goldText}>
                      {t('training.summary.rankUpEyebrow')}
                    </AppText>
                    <AppText variant="h3">
                      {t('training.summary.rankUpTitle', { tier: summary.rankUp.toTier })}
                    </AppText>
                    <AppText variant="tiny" tone="muted">
                      {t('training.summary.rankUpBody', {
                        lift: t(`home.rank.lifts.${summary.rankUp.lift}`),
                        tier: summary.rankUp.toTier,
                      })}
                    </AppText>
                  </View>
                </View>
              ) : null}

              <Card tone="accent" style={styles.achievementCard}>
                <View style={styles.achievementIcon}>
                  <Icon name="trophy" size={22} color={colors.primary} strokeWidth={2} />
                </View>
                <View style={styles.achievementText}>
                  <AppText variant="eyebrow" tone="primary">
                    {t('training.summary.achievementEyebrow')}
                  </AppText>
                  <AppText variant="bodyStrong">{t('training.summary.achievementTitle')}</AppText>
                  <AppText variant="tiny" tone="muted">
                    {t('training.summary.achievementBody', {
                      completed: formatNumber(stats.completedCount, locale),
                      total: formatNumber(stats.setCount, locale),
                    })}
                  </AppText>
                </View>
              </Card>

              <View style={styles.rewardRow}>
                <Card style={styles.rewardCard}>
                  <View style={[styles.rewardIcon, styles.expIcon]}>
                    <Icon name="zap" size={20} color={colors.primary} strokeWidth={2} />
                  </View>
                  <AppText style={styles.rewardValue}>
                    {t('training.summary.expGain', {
                      exp: formatNumber(summary.expEarned, locale),
                    })}
                  </AppText>
                  <AppText variant="tiny" tone="muted">
                    {t('training.summary.expCardLabel')}
                  </AppText>
                </Card>

                <Card style={styles.rewardCard}>
                  <View style={[styles.rewardIcon, styles.proteinIcon]}>
                    <Icon name="currency-protein" size={24} color={colors.accent} />
                  </View>
                  <AppText style={styles.rewardValue}>
                    {t('training.summary.proteinGain', {
                      amount: formatNumber(summary.proteinEarned, locale),
                    })}
                  </AppText>
                  <AppText variant="tiny" tone="muted">
                    {t('training.summary.proteinCardLabel')}
                  </AppText>
                  <AppText variant="tiny" tone="dim">
                    {t('training.summary.balanceArrow', {
                      before: formatNumber(summary.proteinBefore, locale),
                      after: formatNumber(summary.proteinAfter, locale),
                    })}
                  </AppText>
                </Card>
              </View>

              <Card style={styles.levelCard}>
                <View style={styles.levelHead}>
                  <View style={styles.levelTitleRow}>
                    <AppText variant="h2">
                      {t('training.summary.level', {
                        level: formatNumber(summary.level, locale),
                      })}
                    </AppText>
                    {summary.leveledUp ? (
                      <Badge label={t('training.summary.levelUp')} tone="primary" />
                    ) : null}
                  </View>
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
                </View>
              </Card>

              {summary.questTotal > 0 ? (
                <Card style={styles.questsCard}>
                  <View style={styles.questsHead}>
                    <View style={styles.questsIcon}>
                      <Icon name="check-circle" size={20} color={colors.primary} strokeWidth={2} />
                    </View>
                    <View style={styles.questsText}>
                      <AppText variant="smallStrong">{t('training.summary.questsTitle')}</AppText>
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
                      <View
                        key={`${quest.category}-${quest.key}`}
                        style={[styles.questRow, !quest.completed && styles.questRowPending]}
                      >
                        <View style={[styles.questIcon, quest.completed && styles.questIconDone]}>
                          <Icon
                            name={QUEST_ICONS[quest.key]}
                            size={15}
                            color={quest.completed ? colors.primary : colors.textDim}
                            strokeWidth={2}
                          />
                        </View>
                        <View style={styles.questText}>
                          <AppText
                            variant="small"
                            tone={quest.completed ? 'default' : 'muted'}
                            numberOfLines={1}
                          >
                            {t(`home.quests.names.${quest.key}`)}
                          </AppText>
                          <AppText variant="tiny" tone={quest.completed ? 'primary' : 'dim'}>
                            {t(
                              quest.completed
                                ? 'training.summary.questDone'
                                : 'training.summary.questIncomplete',
                            )}
                          </AppText>
                        </View>
                        <Icon
                          name={quest.completed ? 'check-circle' : 'circle'}
                          size={17}
                          color={quest.completed ? colors.primary : colors.textDim}
                          strokeWidth={2.2}
                        />
                      </View>
                    ))}
                  </View>
                </Card>
              ) : null}

              {summary.personalBests.length > 0 ? (
                <Card style={styles.pbCard}>
                  <View style={styles.pbHead}>
                    <Icon name="trophy" size={18} color={colors.primary} strokeWidth={2} />
                    <AppText variant="smallStrong">{t('training.summary.pbTitle')}</AppText>
                  </View>
                  <View style={styles.pbList}>
                    {summary.personalBests.map((best) => (
                      <View key={best.lift} style={styles.pbRow}>
                        <View style={styles.pbIcon}>
                          <Icon
                            name={RANK_ICONS[best.tier]}
                            size={24}
                            color={tierPalette(best.tier).accent}
                          />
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

              <View style={styles.metaFooter}>
                <View style={styles.noticeRow}>
                  <Icon name="info" size={14} color={colors.textDim} strokeWidth={2} />
                  <AppText variant="tiny" style={styles.noticeText}>
                    {t('training.summary.notice')}
                  </AppText>
                </View>
                <AppText variant="tiny" tone="dim">
                  {formatDate(stats.localDate, locale, {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                  })}
                </AppText>
              </View>
            </>
          ) : (
            <InlineNotice
              tone="warning"
              title={t('training.summary.fallbackTitle')}
              body={t('training.summary.fallbackBody')}
            />
          )}

          <View style={styles.actions}>
            {shareSuccess ? (
              <InlineNotice tone="success" body={t('training.summary.shareSuccess')} />
            ) : null}
            {routineSaved ? (
              <InlineNotice tone="success" body={t('training.summary.routineSaved')} />
            ) : null}

            {canSaveRoutine && !routineSaved ? (
              <Button
                label={t('training.summary.saveRoutine')}
                variant="secondary"
                onPress={() => {
                  setRoutineError(null);
                  setRoutinePromptOpen(true);
                }}
                fullWidth
                icon={<Icon name="save" size={17} color={colors.text} strokeWidth={2} />}
                testID="summary-save-routine"
              />
            ) : null}

            <Button
              label={t('training.summary.done')}
              onPress={() => router.replace('/training')}
              fullWidth
              testID="summary-done"
            />
            <Button
              label={t('training.summary.shareCta')}
              variant="secondary"
              onPress={openShare}
              fullWidth
              icon={<Icon name="share" size={17} color={colors.text} strokeWidth={2} />}
              testID="summary-share"
            />
          </View>
        </View>
      </Screen>

      <SavePresetPromptDialog
        visible={routinePromptOpen}
        initialName={stats.name || t('training.defaultName')}
        saving={routineSaving}
        serverError={routineError}
        onSkip={() => {
          if (!routineSaving) setRoutinePromptOpen(false);
        }}
        onSubmit={(name) => void saveFinishedRoutine(name)}
      />

      <ShareWorkoutPromptDialog
        visible={shareOpen}
        saving={shareSaving}
        serverError={shareError}
        onSkip={() => {
          if (!shareSaving) setShareOpen(false);
        }}
        onShare={(input) => void shareFinishedWorkout(input)}
      />
    </>
  );
}

function StatTile({ icon, value, label }: { icon: IconName; value: string; label: string }) {
  return (
    <View style={styles.statTile}>
      <Icon name={icon} size={16} color={colors.primary} strokeWidth={2} />
      <AppText style={styles.statValue} numberOfLines={1}>
        {value}
      </AppText>
      <AppText variant="tiny" tone="muted" align="center" numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    gap: spacing.md,
  },
  hero: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingTop: spacing.xs,
  },
  syncPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(216, 251, 103, 0.28)',
    backgroundColor: colors.limeSurface,
  },
  belStage: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: spacing.xs,
  },
  belGlow: {
    position: 'absolute',
    width: '82%',
    height: '82%',
    borderRadius: radii.pill,
    backgroundColor: colors.limeSurfaceSoft,
    opacity: 0.85,
  },
  sparkleLeft: {
    position: 'absolute',
    top: '12%',
    left: '4%',
  },
  sparkleRight: {
    position: 'absolute',
    top: '26%',
    right: '2%',
  },
  statGrid: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  statTile: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.sm,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  statValue: {
    fontFamily: fonts.display,
    fontSize: 24,
    lineHeight: 28,
    letterSpacing: -0.6,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  rankUpCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: 'rgba(255, 209, 135, 0.32)',
    backgroundColor: colors.goldSurface,
  },
  rankUpIcon: {
    width: 62,
    height: 62,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    backgroundColor: colors.bgDeep,
    borderWidth: 1,
    borderColor: 'rgba(255, 209, 135, 0.28)',
  },
  rankUpText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  goldText: {
    color: colors.gold,
  },
  achievementCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  achievementIcon: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    backgroundColor: colors.bgDeep,
    borderWidth: 1,
    borderColor: 'rgba(216, 251, 103, 0.24)',
  },
  achievementText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  rewardRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: spacing.xs,
  },
  rewardCard: {
    flex: 1,
    minWidth: 0,
    gap: 4,
    padding: spacing.md,
  },
  rewardIcon: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    marginBottom: 2,
  },
  expIcon: {
    backgroundColor: colors.limeSurface,
    borderWidth: 1,
    borderColor: 'rgba(216, 251, 103, 0.24)',
  },
  proteinIcon: {
    backgroundColor: colors.goldSurface,
    borderWidth: 1,
    borderColor: 'rgba(255, 209, 135, 0.24)',
  },
  rewardValue: {
    fontFamily: fonts.display,
    fontSize: 20,
    lineHeight: 24,
    letterSpacing: -0.4,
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
  levelTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexShrink: 1,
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
  questRowPending: {
    opacity: 0.78,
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
  questText: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  pbCard: {
    gap: spacing.sm,
  },
  pbHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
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
    backgroundColor: colors.surfaceSunken,
  },
  pbText: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  metaFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.xs,
    paddingHorizontal: 2,
  },
  noticeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  noticeText: {
    flexShrink: 1,
  },
  actions: {
    gap: spacing.xs,
    paddingTop: spacing.xs,
  },
});
