import { StyleSheet, View } from 'react-native';

import { Icon } from '@/shared/ui/Icon';
import type { RewardSummaryData } from '@/contracts';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatNumber } from '@/shared/i18n/format';
import { colors, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Badge } from '@/shared/ui/Badge';
import { Card } from '@/shared/ui/Card';
import { ProgressBar } from '@/shared/ui/ProgressBar';

const stub: RewardSummaryData = {
  level: 1,
  exp_total: 0,
  exp_into_level: 0,
  exp_for_next_level: 100,
  protein_balance: 0,
  streak_days: 0,
  active_exp_boost_multiplier: null,
};

export function RewardSummary({ data = stub }: { data?: RewardSummaryData }) {
  const { t, locale } = useI18n();

  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <AppText variant="eyebrow" tone="dim">
          {t('units.level')} {data.level}
        </AppText>
        {data.active_exp_boost_multiplier ? (
          <Badge
            label={`EXP ×${data.active_exp_boost_multiplier}`}
            tone="primary"
            icon={<Icon name="zap" size={11} color={colors.primarySoft} strokeWidth={2.4} />}
          />
        ) : null}
      </View>

      <View style={styles.metrics}>
        <Metric
          icon={<Icon name="zap" size={16} color={colors.primary} strokeWidth={2} />}
          label={t('units.exp')}
          value={formatNumber(data.exp_total, locale)}
        />
        <Metric
          icon={<Icon name="currency-protein-sm" size={16} color={colors.accent} strokeWidth={2} />}
          label={t('units.protein')}
          value={formatNumber(data.protein_balance, locale)}
        />
        <Metric
          icon={<Icon name="flame" size={16} color={colors.primarySoft} strokeWidth={2} />}
          label={t('units.streak')}
          value={`${data.streak_days} ${t('units.days')}`}
        />
      </View>

      <View style={styles.progress}>
        <ProgressBar
          value={data.exp_for_next_level > 0 ? data.exp_into_level / data.exp_for_next_level : 0}
          label={t('units.exp')}
        />
        <AppText variant="tiny">
          {formatNumber(data.exp_into_level, locale)} /{' '}
          {formatNumber(data.exp_for_next_level, locale)} {t('units.exp')}
        </AppText>
      </View>
    </Card>
  );
}

function Metric({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.metric}>
      {icon}
      <AppText variant="tiny" tone="dim" uppercase>
        {label}
      </AppText>
      <AppText variant="smallStrong" numberOfLines={1}>
        {value}
      </AppText>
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
    gap: spacing.sm,
  },
  metrics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  metric: {
    flex: 1,
    minWidth: 90,
    gap: 2,
  },
  progress: {
    gap: 6,
  },
});
