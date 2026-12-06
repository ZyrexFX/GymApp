import { Pressable, StyleSheet, View } from 'react-native';
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react-native';
import type { ReactNode } from 'react';

import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from './AppText';

type Tone = 'info' | 'warning' | 'danger' | 'success';

const palettes: Record<Tone, { bg: string; border: string; fg: string; icon: ReactNode }> = {
  info: {
    bg: colors.surfaceSunken,
    border: colors.border,
    fg: colors.textMuted,
    icon: <Info size={18} color={colors.textMuted} strokeWidth={2} />,
  },
  warning: {
    bg: '#3A3220',
    border: 'rgba(251, 191, 36, 0.4)',
    fg: colors.warning,
    icon: <AlertTriangle size={18} color={colors.warning} strokeWidth={2} />,
  },
  danger: {
    bg: '#3A2024',
    border: 'rgba(239, 68, 68, 0.4)',
    fg: colors.dangerSoft,
    icon: <XCircle size={18} color={colors.dangerSoft} strokeWidth={2} />,
  },
  success: {
    bg: '#173325',
    border: 'rgba(34, 197, 94, 0.4)',
    fg: colors.accentSoft,
    icon: <CheckCircle2 size={18} color={colors.accentSoft} strokeWidth={2} />,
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
