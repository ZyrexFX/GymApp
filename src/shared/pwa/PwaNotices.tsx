import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSegments } from 'expo-router';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { usePwa } from '@/shared/pwa/PwaProvider';
import { colors, layout, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Icon } from '@/shared/ui/Icon';
import { Pressable } from '@/shared/ui/Pressable';

/**
 * Global PWA notices shown above the navigation: offline state and the
 * "new version available" banner. They float at the bottom so they never cover
 * the top bar or push the layout on small screens.
 */
export function PwaNotices() {
  const { t } = useI18n();
  const { isOnline, updateReady, applyUpdate } = usePwa();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const segments = useSegments() as unknown as string[];
  const inAppShell = String(segments[0] ?? '') === '(app)';
  const isDesktop = width >= layout.desktopBreakpoint;

  if (isOnline && !updateReady) return null;

  const bottom =
    inAppShell && !isDesktop
      ? insets.bottom + layout.mobileNavHeight + spacing.sm
      : insets.bottom + spacing.md;

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom }]}>
      {!isOnline ? (
        <View
          style={[styles.notice, styles.offlineNotice]}
          accessibilityLiveRegion="polite"
          accessibilityRole="alert"
        >
          <Icon name="warning" size={18} color={colors.warning} strokeWidth={2} />
          <View style={styles.copy}>
            <AppText variant="smallStrong" style={styles.offlineTitle}>
              {t('pwa.offlineTitle')}
            </AppText>
            <AppText variant="tiny" style={styles.noticeBody}>
              {t('pwa.offlineBody')}
            </AppText>
          </View>
        </View>
      ) : null}

      {updateReady ? (
        <View
          style={[styles.notice, styles.updateNotice]}
          accessibilityLiveRegion="polite"
          accessibilityRole="alert"
        >
          <Icon name="refresh" size={18} color={colors.primary} strokeWidth={2} />
          <View style={styles.copy}>
            <AppText variant="smallStrong" style={styles.updateTitle}>
              {t('pwa.updateTitle')}
            </AppText>
            <AppText variant="tiny" style={styles.noticeBody}>
              {t('pwa.updateBody')}
            </AppText>
          </View>
          <Pressable
            onPress={applyUpdate}
            accessibilityRole="button"
            accessibilityLabel={t('pwa.reload')}
            style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
          >
            <AppText variant="smallStrong" style={styles.actionLabel}>
              {t('pwa.reload')}
            </AppText>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 60,
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    gap: spacing.xs,
  },
  notice: {
    width: '100%',
    maxWidth: 520,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
  },
  offlineNotice: {
    backgroundColor: colors.warningSurface,
    borderColor: 'rgba(255, 209, 135, 0.34)',
  },
  updateNotice: {
    backgroundColor: colors.limeSurface,
    borderColor: 'rgba(216, 251, 103, 0.28)',
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  offlineTitle: {
    color: colors.warning,
  },
  updateTitle: {
    color: colors.primary,
  },
  noticeBody: {
    color: colors.textMuted,
  },
  action: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
  },
  actionPressed: {
    backgroundColor: colors.primarySoft,
  },
  actionLabel: {
    color: colors.onPrimary,
  },
});
