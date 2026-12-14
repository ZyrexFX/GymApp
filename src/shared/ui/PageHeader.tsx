import { StyleSheet, View } from 'react-native';
import type { ReactNode } from 'react';

import { spacing } from '@/shared/theme/tokens';
import { AppText } from './AppText';

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <View style={styles.wrap}>
      <View style={styles.text}>
        {eyebrow ? (
          <AppText variant="eyebrow" tone="primary">
            {eyebrow}
          </AppText>
        ) : null}
        <AppText variant="h1">{title}</AppText>
        {subtitle ? (
          <AppText variant="small" tone="muted" style={styles.subtitle}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {action ? <View>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  text: {
    gap: 6,
    flexShrink: 1,
    maxWidth: 680,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 23,
  },
});
