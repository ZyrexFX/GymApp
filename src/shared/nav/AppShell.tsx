import { usePathname, useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/shared/auth/AuthProvider';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatLongDate } from '@/shared/i18n/format';
import { usePwa } from '@/shared/pwa/PwaProvider';
import {
  bottomNavItems,
  isNavActive,
  navGroups,
  navItems,
  type NavItem,
} from '@/shared/nav/nav-items';
import { colors, fonts, layout, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Avatar } from '@/shared/ui/Avatar';
import { Icon } from '@/shared/ui/Icon';
import { Logo } from '@/shared/ui/Logo';
import { useResponsive } from '@/shared/ui/Screen';
import { focusRing } from '@/shared/ui/styles';

export function AppShell({ children }: { children: ReactNode }) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= layout.desktopBreakpoint;
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.root, isDesktop && styles.rootDesktop]}>
      {isDesktop ? (
        <>
          <Sidebar />
          <View style={styles.content}>
            <DesktopTopBar />
            {children}
          </View>
        </>
      ) : (
        <>
          <TopBar topInset={insets.top} />
          <View style={styles.content}>{children}</View>
          <BottomNav bottomInset={insets.bottom} />
        </>
      )}
    </View>
  );
}

function Sidebar() {
  const { profile } = useAuth();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <View style={[styles.sidebar, { paddingTop: insets.top + spacing.lg }]}>
      <Pressable
        onPress={() => router.navigate('/')}
        accessibilityRole="link"
        accessibilityLabel={t('nav.home')}
        style={styles.brand}
      >
        <Logo size={26} wordmarkSize={22} />
      </Pressable>

      <ScrollView
        style={styles.navScroll}
        contentContainerStyle={styles.navContent}
        showsVerticalScrollIndicator={false}
      >
        {navGroups.map((group) => (
          <View key={group.key} style={styles.group}>
            <AppText variant="eyebrow" tone="dim" style={styles.groupLabel}>
              {t(
                group.key === 'main'
                  ? 'nav.groupMain'
                  : group.key === 'play'
                    ? 'nav.groupPlay'
                    : 'nav.groupYou',
              )}
            </AppText>
            <View style={styles.groupItems}>
              {navItems
                .filter((item) => item.group === group.key)
                .map((item) => (
                  <SidebarItem key={item.key} item={item} />
                ))}
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={[styles.sidebarFooter, { paddingBottom: insets.bottom + spacing.md }]}>
        <View style={styles.userCard}>
          <Avatar
            name={profile?.display_name ?? profile?.username ?? 'Physiq'}
            size={38}
            ringColor={colors.primary}
          />
          <View style={styles.userText}>
            <AppText variant="smallStrong" numberOfLines={1}>
              {profile?.display_name ?? profile?.username ?? t('profile.title')}
            </AppText>
            <AppText variant="tiny" numberOfLines={1}>
              {profile ? `@${profile.username}` : t('nav.foundation')}
            </AppText>
          </View>
          <Pressable
            onPress={() => router.navigate('/settings')}
            accessibilityRole="link"
            accessibilityLabel={t('nav.settings')}
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressedBg]}
          >
            <Icon name="settings" size={18} color={colors.textMuted} strokeWidth={2} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function SidebarItem({ item }: { item: NavItem }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const [focused, setFocused] = useState(false);
  const active = isNavActive(pathname, item.href);

  return (
    <Pressable
      onPress={() => router.navigate(item.href)}
      accessibilityRole="link"
      accessibilityLabel={t(`nav.${item.key}`)}
      accessibilityState={{ selected: active }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.sidebarItem,
        active && styles.sidebarItemActive,
        pressed && !active && styles.pressedBg,
        focused ? focusRing : null,
      ]}
    >
      <Icon
        name={item.icon}
        size={20}
        color={active ? colors.primary : colors.textDim}
        strokeWidth={active ? 2.2 : 1.8}
      />
      <AppText
        style={[styles.sidebarLabel, active ? styles.sidebarLabelActive : styles.sidebarLabelIdle]}
      >
        {t(`nav.${item.key}`)}
      </AppText>
      {active ? <View style={styles.activeDot} /> : null}
    </Pressable>
  );
}

function DesktopTopBar() {
  const { t, locale } = useI18n();
  const { canInstall, promptInstall } = usePwa();
  const pathname = usePathname();

  const section =
    navItems.find((item) => item.href !== '/' && isNavActive(pathname, item.href)) ?? null;
  const label = section
    ? t(`nav.${section.key}`)
    : pathname === '/store' || pathname.startsWith('/store/')
      ? t('nav.store')
      : t('nav.home');

  return (
    <View style={styles.desktopTopBar}>
      <AppText variant="small" style={styles.breadcrumb}>
        <AppText variant="smallStrong">{t('common.appName')}</AppText>
        <AppText variant="small" tone="dim">
          {'  /  '}
        </AppText>
        <AppText variant="small">{label}</AppText>
      </AppText>
      <View style={styles.topBarRight}>
        <AppText variant="tiny">{formatLongDate(new Date(), locale)}</AppText>
        {canInstall ? (
          <Pressable
            onPress={() => void promptInstall()}
            accessibilityRole="button"
            accessibilityLabel={t('pwa.install')}
            style={({ pressed }) => [styles.installPill, pressed && styles.installPillPressed]}
          >
            <Icon name="download" size={15} color={colors.onPrimary} strokeWidth={2.2} />
            <AppText variant="smallStrong" style={styles.installPillLabel}>
              {t('pwa.install')}
            </AppText>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function TopBar({ topInset }: { topInset: number }) {
  const { profile } = useAuth();
  const { t } = useI18n();
  const { canInstall, promptInstall } = usePwa();
  const { gutter } = useResponsive();
  const router = useRouter();

  return (
    <View style={[styles.topBar, { paddingTop: topInset }]}>
      <View style={[styles.topBarInner, { paddingHorizontal: gutter }]}>
        <Pressable
          onPress={() => router.navigate('/')}
          accessibilityRole="link"
          accessibilityLabel={t('nav.home')}
          style={[styles.brand, styles.topBarBrand]}
        >
          <Logo size={24} wordmarkSize={21} />
        </Pressable>

        <View style={styles.topActions}>
          {canInstall ? (
            <Pressable
              onPress={() => void promptInstall()}
              accessibilityRole="button"
              accessibilityLabel={t('pwa.install')}
              style={({ pressed }) => [styles.iconButton, pressed && styles.pressedBg]}
            >
              <Icon name="download" size={20} color={colors.primary} strokeWidth={2} />
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => router.navigate('/settings')}
            accessibilityRole="link"
            accessibilityLabel={t('nav.settings')}
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressedBg]}
          >
            <Icon name="settings" size={20} color={colors.textMuted} strokeWidth={2} />
          </Pressable>
          <Pressable
            onPress={() => router.navigate('/profile')}
            accessibilityRole="link"
            accessibilityLabel={t('nav.profile')}
            style={({ pressed }) => [styles.avatarButton, pressed && styles.pressedBg]}
          >
            <Avatar
              name={profile?.display_name ?? profile?.username ?? 'Physiq'}
              size={32}
              ringColor={colors.borderStrong}
            />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function BottomNav({ bottomInset }: { bottomInset: number }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const router = useRouter();

  return (
    <View
      style={[styles.bottomBar, { paddingBottom: bottomInset }]}
      accessibilityRole="tablist"
      accessibilityLabel={t('nav.bottomMenu')}
    >
      <View style={styles.bottomItems}>
        {bottomNavItems.map((item) => {
          const active = isNavActive(pathname, item.href);
          return (
            <Pressable
              key={item.key}
              onPress={() => router.navigate(item.href)}
              accessibilityRole="tab"
              accessibilityLabel={t(`nav.${item.key}`)}
              accessibilityState={{ selected: active }}
              style={({ pressed }) => [styles.bottomItem, pressed && styles.pressedBg]}
            >
              <Icon
                name={item.icon}
                size={22}
                color={active ? colors.primary : colors.textDim}
                strokeWidth={active ? 2.2 : 1.8}
              />
              <AppText
                style={[styles.bottomLabel, { color: active ? colors.primary : colors.textDim }]}
                numberOfLines={1}
              >
                {t(`nav.${item.key}`)}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  rootDesktop: {
    flexDirection: 'row',
  },
  content: {
    flex: 1,
    minWidth: 0,
  },
  sidebar: {
    width: layout.sidebarWidth,
    borderRightWidth: 1,
    borderRightColor: '#1F2326',
    backgroundColor: colors.bgGlow,
    paddingHorizontal: spacing.md,
  },
  brand: {
    alignSelf: 'flex-start',
    paddingVertical: 6,
    borderRadius: radii.sm,
  },
  topBarBrand: {
    alignSelf: 'center',
    height: 44,
    justifyContent: 'center',
    paddingVertical: 0,
  },
  navScroll: {
    flex: 1,
    marginTop: spacing.lg,
  },
  navContent: {
    gap: spacing.lg,
    paddingBottom: spacing.lg,
  },
  group: {
    gap: 6,
  },
  groupLabel: {
    paddingHorizontal: 12,
    fontSize: 10,
    letterSpacing: 1.6,
  },
  groupItems: {
    gap: 4,
  },
  sidebarItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 46,
    paddingHorizontal: 12,
    borderRadius: radii.md,
  },
  sidebarItemActive: {
    backgroundColor: colors.limeSurface,
  },
  sidebarLabel: {
    flex: 1,
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    lineHeight: 20,
  },
  sidebarLabelActive: {
    color: colors.primary,
    fontFamily: fonts.bodySemiBold,
  },
  sidebarLabelIdle: {
    color: colors.textMuted,
  },
  activeDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.primary,
  },
  pressedBg: {
    backgroundColor: colors.surfaceSunken,
  },
  sidebarFooter: {
    gap: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: '#242A2C',
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  userText: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
  },
  desktopTopBar: {
    height: layout.topBarHeight,
    paddingHorizontal: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  breadcrumb: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  topBarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  installPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
  },
  installPillPressed: {
    backgroundColor: colors.primarySoft,
  },
  installPillLabel: {
    color: colors.onPrimary,
  },
  topBar: {
    backgroundColor: colors.bg,
  },
  topBarInner: {
    height: layout.topBarHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  avatarButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
  },
  bottomBar: {
    backgroundColor: colors.bg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  bottomItems: {
    height: layout.mobileNavHeight,
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingHorizontal: 8,
    paddingTop: 6,
  },
  bottomItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 48,
    borderRadius: radii.sm,
  },
  bottomLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    lineHeight: 13,
  },
});
