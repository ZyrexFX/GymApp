import { StyleSheet, View } from 'react-native';
import type { ReactNode } from 'react';

import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from './AppText';
import { Button } from './Button';

export function EmptyState({
  icon,
  title,
  body,
  actionLabel,
  onAction,
  footer,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
  footer?: ReactNode;
}) {
  return (
    <View style={styles.container}>
      <View style={styles.iconWrap}>{icon}</View>
      <View style={styles.text}>
        <AppText variant="h3" align="center">
          {title}
        </AppText>
        <AppText variant="small" align="center" style={styles.body}>
          {body}
        </AppText>
      </View>
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} variant="secondary" size="sm" />
      ) : null}
      {footer}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceSunken,
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  text: {
    gap: 6,
    maxWidth: 440,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
  },
});
