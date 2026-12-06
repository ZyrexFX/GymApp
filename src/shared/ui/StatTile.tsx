import { StyleSheet, View } from 'react-native';
import type { ReactNode } from 'react';

import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from './AppText';
import { Card } from './Card';

export function StatTile({
  label,
  value,
  unit,
  hint,
  icon,
  accent,
}: {
  label: string;
  value: string;
  unit?: string;
  hint?: string;
  icon?: ReactNode;
  accent?: boolean;
}) {
  return (
    <Card padding="md" tone={accent ? 'accent' : 'default'} style={styles.card}>
      <View style={styles.topRow}>
        <AppText variant="eyebrow" tone={accent ? 'primary' : 'dim'}>
          {label}
        </AppText>
        {icon ? <View style={styles.icon}>{icon}</View> : null}
      </View>
      <View style={styles.valueRow}>
        <AppText
          variant="numeric"
          style={accent ? { color: colors.primary } : undefined}
          numberOfLines={1}
        >
          {value}
        </AppText>
        {unit ? (
          <AppText variant="small" tone="muted" style={styles.unit}>
            {unit}
          </AppText>
        ) : null}
      </View>
      {hint ? (
        <AppText variant="tiny" numberOfLines={2}>
          {hint}
        </AppText>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flexGrow: 1,
    flexBasis: 180,
    minHeight: 132,
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
  },
  unit: {
    paddingBottom: 4,
  },
  icon: {
    width: 32,
    height: 32,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSunken,
  },
});
