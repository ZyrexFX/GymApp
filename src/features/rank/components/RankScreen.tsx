import { useRouter } from 'expo-router';
import { Icon } from '@/shared/ui/Icon';
import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { PageHeader } from '@/shared/ui/PageHeader';
import { Screen } from '@/shared/ui/Screen';
import { useRank } from '../hooks/useRank';
import { formatAchievedAt } from '../lib/rankFormat';
import { LiftRankCard } from './LiftRankCard';

export function RankScreen() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { snapshot, loading, error, confirmingId, confirmError, refresh, confirm } = useRank();

  const hasData = Boolean(
    snapshot?.lifts.some((lift) => lift.active !== null || lift.all_time !== null),
  );

  const policyNotice =
    snapshot?.policy === 'missing_gender'
      ? {
          title: t('rank.policyMissingTitle'),
          body: t('rank.policyMissingBody'),
        }
      : snapshot?.policy === 'unsupported_gender'
        ? {
            title: t('rank.policyUnsupportedTitle'),
            body: t('rank.policyUnsupportedBody'),
          }
        : null;

  return (
    <Screen>
      <PageHeader
        title={t('rank.title')}
        subtitle={t('rank.description')}
        action={
          <Button
            label={t('rank.refresh')}
            variant="secondary"
            size="sm"
            loading={loading}
            disabled={loading}
            onPress={() => void refresh()}
            icon={<Icon name="refresh" size={16} color={colors.textMuted} strokeWidth={2} />}
          />
        }
      />

      {error ? (
        error === 'not_configured' ? (
          <InlineNotice tone="warning" body={t('errors.notConfigured')} />
        ) : (
          <InlineNotice
            tone="danger"
            body={t('rank.loadError')}
            actionLabel={t('common.retry')}
            onAction={() => void refresh()}
          />
        )
      ) : null}

      {policyNotice ? (
        <InlineNotice
          tone="warning"
          title={policyNotice.title}
          body={policyNotice.body}
        />
      ) : null}

      {confirmError ? <InlineNotice tone="danger" body={t('rank.confirmError')} /> : null}

      {loading && !snapshot ? (
        <AppText variant="small" tone="muted">
          {t('common.loading')}
        </AppText>
      ) : null}

      {!loading && !error && (!snapshot || !hasData) ? (
        <EmptyState
          icon={<Icon name="trophy" size={30} color={colors.primary} strokeWidth={2} />}
          title={t('rank.noDataTitle')}
          body={t('rank.noDataBody')}
          actionLabel={t('rank.goTraining')}
          onAction={() => router.push('/training')}
        />
      ) : null}

      {snapshot && hasData ? (
        <>
          <View style={styles.grid}>
            {snapshot.lifts.map((lift) => (
              <LiftRankCard
                key={lift.lift}
                lift={lift}
                locale={locale}
                confirmingId={confirmingId}
                onConfirm={(recordId) => void confirm(recordId)}
              />
            ))}
          </View>
          <View style={styles.footer}>
            <AppText variant="tiny">
              {t('rank.windowNote', { days: snapshot.active_window_days })}
            </AppText>
            <AppText variant="tiny">
              {t('rank.updatedLabel', {
                date: formatAchievedAt(snapshot.generated_at, locale),
              })}
            </AppText>
          </View>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'stretch',
    gap: spacing.lg,
  },
  footer: {
    gap: 2,
  },
});
