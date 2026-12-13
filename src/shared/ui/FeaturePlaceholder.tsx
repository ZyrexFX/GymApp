import { StyleSheet, View } from 'react-native';
import { Icon } from '@/shared/ui/Icon';
import type { ReactNode } from 'react';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, fonts, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from './AppText';
import { Badge } from './Badge';
import { Card } from './Card';
import { PageHeader } from './PageHeader';
import { Screen } from './Screen';

type FeatureModule =
  | 'training'
  | 'nutrition'
  | 'social'
  | 'game'
  | 'rank'
  | 'store'
  | 'profile';

export function FeaturePlaceholder({
  module,
  icon,
  action,
  children,
}: {
  module: FeatureModule;
  icon: ReactNode;
  action?: ReactNode;
  children?: ReactNode;
}) {
  const { t, tList } = useI18n();
  const planned = tList(`${module}.planned`);

  return (
    <Screen>
      <PageHeader
        eyebrow={t(`${module}.eyebrow`)}
        title={t(`${module}.title`)}
        subtitle={t(`${module}.description`)}
        action={action}
      />

      <Card style={styles.card}>
        <View style={styles.top}>
          <View style={styles.iconBox}>{icon}</View>
          <View style={styles.topText}>
            <View style={styles.badges}>
              <Badge label={t(`${module}.status`)} tone="accent" />
              <Badge label={t('nav.foundation')} tone="neutral" />
            </View>
            <AppText variant="body" style={styles.statusBody}>
              {t(`${module}.statusBody`)}
            </AppText>
          </View>
        </View>

        <View style={styles.branchRow}>
          <Icon name="git-branch" size={15} color={colors.textDim} strokeWidth={2} />
          <AppText variant="tiny" style={styles.branch}>
            {t(`${module}.branch`)}
          </AppText>
        </View>

        <View style={styles.divider} />

        <AppText variant="eyebrow" tone="dim">
          {t('nav.foundation')}
        </AppText>
        <View style={styles.list}>
          {planned.map((item) => (
            <View key={item} style={styles.listItem}>
              <Icon name="arrow-right" size={16} color={colors.primary} strokeWidth={2} />
              <AppText variant="small" style={styles.listText}>
                {item}
              </AppText>
            </View>
          ))}
        </View>

        {action ? <View style={styles.action}>{action}</View> : null}
      </Card>

      {children}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.lg,
    padding: spacing.lg,
  },
  top: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'flex-start',
  },
  iconBox: {
    width: 64,
    height: 64,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSunken,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  topText: {
    flex: 1,
    gap: spacing.sm,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  statusBody: {
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 23,
  },
  branchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceSunken,
    borderWidth: 1,
    borderColor: colors.border,
  },
  branch: {
    fontFamily: fonts.bodyMedium,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
  },
  list: {
    gap: 10,
    marginTop: -4,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  listText: {
    flex: 1,
    lineHeight: 21,
  },
  action: {
    alignItems: 'flex-start',
  },
});
