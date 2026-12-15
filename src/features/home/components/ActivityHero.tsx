import { StyleSheet, View } from 'react-native';

import type { GameSummary } from '@/features/game/types';
import { levelProgress } from '@/features/game/lib/gameSummary';
import type { DailyExpBreakdown } from '@/features/game/lib/dailyExp';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatNumber } from '@/shared/i18n/format';
import { colors, fonts, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Card } from '@/shared/ui/Card';
import { Icon } from '@/shared/ui/Icon';
import { ProgressBar } from '@/shared/ui/ProgressBar';

export function ActivityHero({
  summary,
  daily,
  isDesktop,
}: {
  summary: GameSummary | null;
  daily: DailyExpBreakdown;
  isDesktop: boolean;
}) {
  const { t, locale } = useI18n();
  const level = summary?.currentLevel ?? 1;
  const progress = levelProgress(summary?.totalExp ?? 0, level);
  const streak = summary?.currentStreak ?? 0;

  return (
    <Card tone="accent" padding="lg" style={[styles.hero, isDesktop && styles.heroDesktop]}>
      <View style={[styles.art, isDesktop && styles.artDesktop]} pointerEvents="none">
        <Icon name="train" size={isDesktop ? 168 : 118} color={colors.primary} strokeWidth={1.1} />
        <Icon name="star" size={18} color={colors.primarySoft} strokeWidth={1.8} style={styles.starA} />
        <Icon name="star" size={12} color={colors.primarySoft} strokeWidth={1.8} style={styles.starB} />
      </View>

      <View style={[styles.main, isDesktop && styles.mainDesktop]}>
        <AppText variant="eyebrow" tone="primary">
          {t('home.hero.label')}
        </AppText>
        <AppText style={styles.level}>
          {t('home.hero.level', { level: formatNumber(level, locale) })}
        </AppText>
        <AppText variant="smallStrong" style={styles.expLine}>
          {t('home.hero.expProgress', {
            current: formatNumber(progress.currentExp, locale),
            total: formatNumber(progress.spanExp, locale),
          })}
        </AppText>
        <ProgressBar value={progress.ratio} height={10} label={t('home.hero.label')} />
        <AppText variant="tiny" style={styles.remaining}>
          {t('home.hero.remaining', { exp: formatNumber(progress.remainingExp, locale) })}
        </AppText>
      </View>

      {!isDesktop ? (
        <View style={styles.streakChip}>
          <Icon name="flame" size={15} color={colors.gold} strokeWidth={2} />
          <AppText style={styles.streakChipText}>
            {t('home.hero.streakDays', { days: streak })}
          </AppText>
        </View>
      ) : null}

      {isDesktop ? (
        <View style={styles.sidePanel}>
          <View style={styles.streakRow}>
            <Icon name="flame" size={16} color={colors.gold} strokeWidth={2} />
            <AppText variant="eyebrow" tone="primary">
              {t('home.hero.streakDays', { days: streak })}
            </AppText>
          </View>
          <View style={styles.baseExp}>
            <AppText variant="tiny" tone="muted">
              {t('home.hero.baseExp')}
            </AppText>
            <AppText variant="smallStrong" style={styles.baseExpValue}>
              {t('home.hero.baseExpValue', {
                earned: formatNumber(daily.baseExp, locale),
                cap: formatNumber(daily.baseCap, locale),
              })}
            </AppText>
            <ProgressBar
              value={daily.baseExp / daily.baseCap}
              height={6}
              trackColor={colors.surfaceSunken}
            />
          </View>
        </View>
      ) : null}
    </Card>
  );
}

export function BaseExpCard({ daily }: { daily: DailyExpBreakdown }) {
  const { t, locale } = useI18n();

  return (
    <Card tone="default" padding="md" style={styles.baseCard}>
      <View style={styles.baseCardHead}>
        <AppText variant="small" tone="muted">
          {t('home.hero.baseExp')}
        </AppText>
        <AppText variant="smallStrong" tone="primary">
          {t('home.hero.baseExpValue', {
            earned: formatNumber(daily.baseExp, locale),
            cap: formatNumber(daily.baseCap, locale),
          })}
        </AppText>
      </View>
      <ProgressBar value={daily.baseExp / daily.baseCap} height={8} />
    </Card>
  );
}

const styles = StyleSheet.create({
  hero: {
    position: 'relative',
    overflow: 'hidden',
    gap: spacing.sm,
    minHeight: 172,
  },
  heroDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    minHeight: 196,
    paddingVertical: spacing.lg,
  },
  main: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
    paddingRight: 96,
  },
  mainDesktop: {
    paddingRight: 200,
  },
  level: {
    fontFamily: fonts.display,
    fontSize: 40,
    lineHeight: 42,
    letterSpacing: -1.4,
    color: colors.text,
  },
  expLine: {
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  remaining: {
    marginTop: 2,
  },
  art: {
    position: 'absolute',
    right: 6,
    top: 16,
    opacity: 0.9,
  },
  artDesktop: {
    right: 246,
    top: 12,
  },
  starA: {
    position: 'absolute',
    top: -4,
    left: -6,
  },
  starB: {
    position: 'absolute',
    bottom: 6,
    right: 4,
  },
  streakChip: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.goldSurface,
    borderWidth: 1,
    borderColor: 'rgba(255, 209, 135, 0.28)',
  },
  streakChipText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    lineHeight: 15,
    color: colors.gold,
  },
  sidePanel: {
    width: 236,
    flexShrink: 0,
    gap: spacing.sm,
    alignSelf: 'stretch',
    justifyContent: 'center',
    padding: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: 'rgba(15, 18, 19, 0.34)',
    borderWidth: 1,
    borderColor: 'rgba(216, 251, 103, 0.18)',
  },
  streakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  baseExp: {
    gap: 4,
  },
  baseExpValue: {
    fontVariant: ['tabular-nums'],
  },
  baseCard: {
    gap: spacing.xs,
  },
  baseCardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
});
