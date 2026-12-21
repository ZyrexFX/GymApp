import { StyleSheet, View } from 'react-native';

import type { RankTier } from '@/contracts';
import { rankLiftOrder, type RankSnapshot } from '@/features/rank/types';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { webTransition } from '@/shared/motion/transitions';
import { colors, fonts, motion, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Card } from '@/shared/ui/Card';
import { Icon } from '@/shared/ui/Icon';
import { SectionHeader } from '@/shared/ui/SectionHeader';

function tierColor(tier: RankTier | null | undefined): string {
  switch (tier) {
    case 'Elite':
    case 'Diamond':
    case 'Platinum':
      return colors.primary;
    case 'Gold':
      return colors.gold;
    case 'Silver':
      return colors.accentSoft;
    case 'Bronze':
      return '#E6A36B';
    case 'Iron':
      return colors.textMuted;
    default:
      return colors.textDim;
  }
}

export function StrengthRankCard({
  snapshot,
  loading,
  onOpen,
}: {
  snapshot: RankSnapshot | null;
  loading: boolean;
  onOpen: () => void;
}) {
  const { t } = useI18n();

  return (
    <Card style={styles.card}>
      <SectionHeader
        title={t('home.rank.title')}
        actionLabel={t('home.rank.detail')}
        onAction={onOpen}
      />

      <View style={styles.grid}>
        {rankLiftOrder.map((lift) => {
          const record = snapshot?.lifts.find((item) => item.lift === lift)?.active ?? null;
          const tier = record?.tier ?? 'Unranked';
          return (
            <View
              key={lift}
              style={[
                styles.tile,
                webTransition(['background-color', 'border-color'], motion.base),
              ]}
            >
              <View style={styles.iconBox}>
                <Icon name="rank" size={18} color={tierColor(tier)} strokeWidth={2} />
              </View>
              <View style={styles.text}>
                <AppText variant="tiny" numberOfLines={1} style={styles.label}>
                  {t(`home.rank.lifts.${lift}`)}
                </AppText>
                <AppText
                  style={[
                    styles.tier,
                    { color: tierColor(tier) },
                    webTransition(['color'], motion.base),
                  ]}
                  numberOfLines={1}
                >
                  {tier}
                </AppText>
              </View>
            </View>
          );
        })}
      </View>

      {!snapshot && loading ? <AppText variant="tiny">{t('common.loading')}</AppText> : null}
      {snapshot && snapshot.lifts.every((lift) => lift.active === null) ? (
        <AppText variant="tiny">{t('home.rank.emptyHint')}</AppText>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
  },
  grid: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  tile: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 6,
    paddingVertical: 10,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceSunken,
    borderWidth: 1,
    borderColor: colors.border,
  },
  iconBox: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: colors.surface,
  },
  text: {
    width: '100%',
    alignItems: 'center',
    gap: 1,
  },
  tier: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    lineHeight: 18,
  },
  label: {
    textAlign: 'center',
  },
});
