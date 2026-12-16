import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import type { Locale } from '@/shared/i18n/types';
import { fonts, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { ProgressBar } from '@/shared/ui/ProgressBar';
import { formatAchievedAt, formatGapKg } from '../lib/rankFormat';
import {
  formatRatioDisplay,
  formatSignedKg,
  rankProgress,
  tierPalette,
} from '../lib/rankPresentation';
import { rankColors, rankType } from '../lib/rankTheme';
import type { RankLift, RankLiftKey } from '../types';

const liftIcons: Record<RankLiftKey, IconName> = {
  squat: 'lift-squat',
  bench: 'lift-bench',
  deadlift: 'lift-deadlift',
};

export function LiftRankCard({
  lift,
  locale,
  confirmingId,
  onConfirm,
  isDesktop = false,
}: {
  lift: RankLift;
  locale: Locale;
  confirmingId: string | null;
  onConfirm: (recordId: string) => void;
  isDesktop?: boolean;
}) {
  const { t } = useI18n();
  const active = lift.active;
  const allTime = lift.all_time;
  const pending = lift.pending;
  const confirming = pending ? confirmingId === pending.record_id : false;
  const accent = tierPalette(active?.tier).accent;
  const allTimeAccent = tierPalette(allTime?.tier).accent;
  const nextTier = active && active.tier !== 'Unranked' ? lift.next_tier : null;
  const gapLabel = nextTier
    ? t('rank.nextTier', {
        gap: formatSignedKg(nextTier.gap_kg, locale),
        tier: nextTier.tier,
      })
    : null;

  return (
    <View style={[styles.card, isDesktop && styles.cardDesktop]}>
      <View style={[styles.header, isDesktop && styles.headerDesktop]}>
        <View style={[styles.iconTile, isDesktop && styles.iconTileDesktop]}>
          <Icon
            name={liftIcons[lift.lift]}
            size={isDesktop ? 18 : 22}
            color={accent}
            strokeWidth={2}
          />
        </View>
        <AppText style={[rankType.cardTitle, styles.title]} numberOfLines={1}>
          {t(`rank.lifts.${lift.lift}`)}
        </AppText>
        <View style={styles.badge}>
          <AppText style={[rankType.badge, { color: accent }]} numberOfLines={1}>
            {active?.tier ?? 'Unranked'}
          </AppText>
        </View>
      </View>

      {active ? (
        <>
          <View style={[styles.metrics, isDesktop && styles.metricsDesktop]}>
            <View style={styles.metric}>
              <AppText style={rankType.metricLabel}>{t('rank.ratioLabel')}</AppText>
              <AppText style={rankType.metricValue}>
                {formatRatioDisplay(active.ratio, locale)}
              </AppText>
            </View>
            <View style={styles.metric}>
              <AppText style={rankType.metricLabel}>{t('rank.e1rmLabel')}</AppText>
              <AppText style={rankType.metricValue}>{formatGapKg(active.e1rm_kg, locale)}</AppText>
            </View>
          </View>

          {nextTier && gapLabel ? (
            <View style={styles.progress}>
              <ProgressBar
                value={rankProgress(active, nextTier)}
                height={isDesktop ? 6 : 5}
                color={accent}
                trackColor={rankColors.track}
                label={gapLabel}
              />
              <AppText style={[rankType.gap, { color: accent }]}>{gapLabel}</AppText>
            </View>
          ) : active.tier !== 'Unranked' ? (
            <AppText style={[rankType.gap, { color: accent }]}>{t('rank.topTier')}</AppText>
          ) : null}

          <AppText style={rankType.meta} numberOfLines={2}>
            {t('rank.setLine', {
              weight: formatGapKg(active.weight_kg, locale),
              reps: active.reps,
            })}
            {' · '}
            {t('rank.achievedLabel', {
              date: formatAchievedAt(active.achieved_at, locale),
            })}
          </AppText>
        </>
      ) : (
        <View style={styles.empty}>
          <AppText style={[rankType.meta, { color: rankColors.heading }]}>
            {t('rank.noActive')}
          </AppText>
          <AppText style={rankType.meta}>{t('rank.noActiveBody')}</AppText>
        </View>
      )}

      <View style={styles.divider} />

      <View style={styles.allTime}>
        <AppText style={styles.allTimeLabel}>{t('rank.allTimeLabel')}</AppText>
        {allTime ? (
          <>
            <AppText style={[rankType.meta, { color: allTimeAccent }]}>{allTime.tier}</AppText>
            <AppText style={rankType.meta}>{formatRatioDisplay(allTime.ratio, locale)}</AppText>
            <AppText style={rankType.meta}>{formatGapKg(allTime.e1rm_kg, locale)}</AppText>
            <AppText
              style={[rankType.meta, styles.allTimeDate, isDesktop && styles.allTimeDateDesktop]}
              numberOfLines={1}
            >
              {formatAchievedAt(allTime.achieved_at, locale)}
            </AppText>
          </>
        ) : (
          <AppText style={rankType.meta}>{t('rank.noAllTime')}</AppText>
        )}
      </View>

      {pending ? (
        <View style={styles.pending}>
          <InlineNotice
            tone="warning"
            title={t('rank.pendingTitle')}
            body={t('rank.pendingBody', {
              e1rm: formatGapKg(pending.e1rm_kg, locale),
              date: formatAchievedAt(pending.achieved_at, locale),
            })}
          />
          <Button
            label={confirming ? t('rank.confirming') : t('rank.confirm')}
            variant="secondary"
            size="sm"
            loading={confirming}
            disabled={confirming}
            onPress={() => onConfirm(pending.record_id)}
            testID={`rank-confirm-${lift.lift}`}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    gap: spacing.xs,
    padding: 13,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: rankColors.cardBorder,
    backgroundColor: rankColors.card,
  },
  cardDesktop: {
    flex: 1,
    minWidth: 0,
    gap: 10,
    padding: 14,
    borderRadius: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
  },
  headerDesktop: {
    minHeight: 36,
    gap: 8,
  },
  iconTile: {
    width: 44,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: rankColors.chip,
  },
  iconTileDesktop: {
    width: 34,
    height: 34,
    borderRadius: 9,
  },
  title: {
    flex: 1,
    minWidth: 0,
  },
  badge: {
    height: 20,
    paddingHorizontal: 8,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: rankColors.badge,
  },
  metrics: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: 2,
  },
  metricsDesktop: {
    gap: 16,
    marginTop: 4,
  },
  metric: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  progress: {
    gap: 8,
  },
  empty: {
    gap: 2,
    paddingVertical: 2,
  },
  divider: {
    height: 1,
    marginVertical: 2,
    backgroundColor: rankColors.cardBorder,
  },
  allTime: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: 8,
    rowGap: 2,
  },
  allTimeLabel: {
    ...rankType.meta,
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: rankColors.heading,
  },
  allTimeDate: {
    marginLeft: 'auto',
  },
  allTimeDateDesktop: {
    display: 'none',
  },
  pending: {
    gap: spacing.sm,
    marginTop: 4,
  },
});
