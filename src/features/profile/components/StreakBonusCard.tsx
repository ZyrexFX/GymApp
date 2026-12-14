import { StyleSheet, View } from 'react-native';
import type { ReactNode } from 'react';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Card } from '@/shared/ui/Card';
import { STREAK_PROTEIN_MILESTONES } from '../lib/profileItems';

export function StreakBonusCard({ children }: { children?: ReactNode }) {
  const { t } = useI18n();

  const milestones = STREAK_PROTEIN_MILESTONES.map(({ days, amount }) =>
    t('profile.streak.milestone', { days, amount }),
  ).join(' · ');

  return (
    <Card tone="sunken" style={styles.card}>
      <AppText variant="eyebrow">{t('profile.streak.title')}</AppText>
      <AppText variant="small" style={styles.body}>
        {milestones}
      </AppText>
      {children}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.xs,
  },
  body: {
    color: colors.textMuted,
  },
});
