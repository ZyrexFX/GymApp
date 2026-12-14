import { StyleSheet, View } from 'react-native';

import type { RankTier } from '@/contracts';
import { useI18n } from '@/shared/i18n/I18nProvider';
import type { Locale } from '@/shared/i18n/types';
import { colors, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { ProgressBar } from '@/shared/ui/ProgressBar';
import { formatAchievedAt, formatGapKg, formatRatio } from '../lib/rankFormat';
import type { RankLift } from '../types';

type Tone = 'neutral' | 'primary' | 'accent' | 'warning' | 'danger';

function tierTone(tier: RankTier | null | undefined): Tone {
  switch (tier) {
    case 'Elite':
    case 'Diamond':
      return 'primary';
    case 'Platinum':
      return 'accent';
    case 'Gold':
      return 'warning';
    default:
      return 'neutral';
  }
}

export function LiftRankCard({
  lift,
  locale,
  confirmingId,
  onConfirm,
}: {
  lift: RankLift;
  locale: Locale;
  confirmingId: string | null;
  onConfirm: (recordId: string) => void;
}) {
  const { t } = useI18n();
  const active = lift.active;
  const allTime = lift.all_time;
  const pending = lift.pending;
  const confirming = pending ? confirmingId === pending.record_id : false;

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <View style={styles.heading}>
          <AppText variant="tiny" tone="dim">
            {t('rank.activeLabel')}
          </AppText>
          <AppText variant="h3">{t(`rank.lifts.${lift.lift}`)}</AppText>
        </View>
        <Badge label={active?.tier ?? 'Unranked'} tone={tierTone(active?.tier)} />
      </View>

      {active ? (
        <>
          <View style={styles.metrics}>
            <View style={styles.metric}>
              <AppText variant="tiny" tone="dim">
                {t('rank.ratioLabel')}
              </AppText>
              <AppText variant="h2" style={styles.metricValue}>
                {formatRatio(active.ratio, locale)}
              </AppText>
            </View>
            <View style={styles.metric}>
              <AppText variant="tiny" tone="dim">
                {t('rank.e1rmLabel')}
              </AppText>
              <AppText variant="h2" style={styles.metricValue}>
                {formatGapKg(active.e1rm_kg, locale)}
              </AppText>
            </View>
          </View>

          <AppText variant="tiny">
            {t('rank.setLine', {
              weight: formatGapKg(active.weight_kg, locale),
              reps: active.reps,
            })}
          </AppText>
          <AppText variant="tiny">
            {t('rank.achievedLabel', {
              date: formatAchievedAt(active.achieved_at, locale),
            })}
          </AppText>

          {active.tier === 'Unranked' ? null : lift.next_tier ? (
            <View style={styles.progress}>
              <ProgressBar
                value={active.ratio / lift.next_tier.target_ratio}
                label={t('rank.nextTier', {
                  gap: formatGapKg(lift.next_tier.gap_kg, locale),
                  tier: lift.next_tier.tier,
                })}
              />
              <AppText variant="smallStrong" tone="primarySoft">
                {t('rank.nextTier', {
                  gap: formatGapKg(lift.next_tier.gap_kg, locale),
                  tier: lift.next_tier.tier,
                })}
              </AppText>
            </View>
          ) : (
            <AppText variant="tiny">{t('rank.topTier')}</AppText>
          )}
        </>
      ) : (
        <View style={styles.empty}>
          <AppText variant="smallStrong">{t('rank.noActive')}</AppText>
          <AppText variant="tiny">{t('rank.noActiveBody')}</AppText>
        </View>
      )}

      <View style={styles.divider} />

      <AppText variant="tiny" tone="dim">
        {t('rank.allTimeLabel')}
      </AppText>
      {allTime ? (
        <View style={styles.allTime}>
          <Badge label={allTime.tier} tone={tierTone(allTime.tier)} />
          <View style={styles.allTimeValues}>
            <AppText variant="smallStrong">{formatRatio(allTime.ratio, locale)}</AppText>
            <AppText variant="tiny">{formatGapKg(allTime.e1rm_kg, locale)}</AppText>
            <AppText variant="tiny">
              {formatAchievedAt(allTime.achieved_at, locale)}
            </AppText>
          </View>
        </View>
      ) : (
        <AppText variant="tiny">{t('rank.noAllTime')}</AppText>
      )}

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
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flexGrow: 1,
    flexBasis: 310,
    minWidth: 0,
    gap: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  heading: {
    gap: 2,
    flexShrink: 1,
  },
  metrics: {
    flexDirection: 'row',
    gap: spacing.lg,
    marginTop: spacing.xs,
  },
  metric: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  metricValue: {
    fontVariant: ['tabular-nums'],
  },
  progress: {
    gap: spacing.xs,
    marginTop: spacing.xxs,
  },
  empty: {
    gap: 4,
    paddingVertical: spacing.xs,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    marginVertical: spacing.xs,
  },
  allTime: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flexWrap: 'wrap',
  },
  allTimeValues: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  pending: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
