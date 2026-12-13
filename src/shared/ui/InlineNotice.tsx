import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '@/shared/ui/Icon';
import type { ReactNode } from 'react';

import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from './AppText';

type Tone = 'info' | 'warning' | 'danger' | 'success';

const palettes: Record<Tone, { bg: string; border: string; fg: string; icon: ReactNode }> = {
  info: {
    bg: colors.surfaceSunken,
    border: colors.border,
    fg: colors.textMuted,
    icon: <Icon name="info" size={18} color={colors.textMuted} strokeWidth={2} />,
  },
  warning: {
    bg: colors.warningSurface,
    border: 'rgba(255, 209, 135, 0.34)',
    fg: colors.warning,
    icon: <Icon name="warning" size={18} color={colors.warning} strokeWidth={2} />,
  },
  danger: {
    bg: colors.dangerSurface,
    border: 'rgba(248, 113, 113, 0.34)',
    fg: colors.dangerSoft,
    icon: <Icon name="x-circle" size={18} color={colors.dangerSoft} strokeWidth={2} />,
  },
  success: {
    bg: colors.limeSurface,
    border: 'rgba(216, 251, 103, 0.28)',
    fg: colors.primary,
    icon: <Icon name="check-circle" size={18} color={colors.primary} strokeWidth={2} />,
  },
};

export function InlineNotice({
  tone = 'info',
  title,
  body,
  actionLabel,
  onAction,
}: {
  tone?: Tone;
  title?: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const palette = palettes[tone];

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.container,
        { backgroundColor: palette.bg, borderColor: palette.border },
      ]}
    >
      <View style={styles.icon}>{palette.icon}</View>
      <View style={styles.content}>
        {title ? (
          <AppText variant="smallStrong" style={{ color: palette.fg }}>
            {title}
          </AppText>
        ) : null}
        <AppText variant="small" style={styles.body}>
          {body}
        </AppText>
        {actionLabel && onAction ? (
          <Pressable
            onPress={onAction}
            accessibilityRole="link"
            style={styles.action}
          >
            <AppText variant="smallStrong" style={{ color: palette.fg }}>
              {actionLabel}
            </AppText>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    alignItems: 'flex-start',
  },
  icon: {
    paddingTop: 1,
  },
  content: {
    flex: 1,
    gap: 3,
  },
  body: {
    color: colors.textMuted,
  },
  action: {
    alignSelf: 'flex-start',
    minHeight: 32,
    justifyContent: 'center',
    marginTop: 2,
  },
});
