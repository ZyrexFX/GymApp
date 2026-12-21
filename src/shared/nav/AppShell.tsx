import { usePathname, useRouter } from 'expo-router';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/shared/auth/AuthProvider';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatLongDate } from '@/shared/i18n/format';
import { useReduceMotion } from '@/shared/motion/ReduceMotionProvider';
import { webTransition } from '@/shared/motion/transitions';
import { usePwa } from '@/shared/pwa/PwaProvider';
import {
  bottomNavItems,
  isNavActive,
  navGroups,
  navItems,
  type NavItem,
} from '@/shared/nav/nav-items';
import { colors, fonts, layout, motion, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Avatar } from '@/shared/ui/Avatar';
import { Icon } from '@/shared/ui/Icon';
import { Logo } from '@/shared/ui/Logo';
import { Pressable } from '@/shared/ui/Pressable';
import { useResponsive } from '@/shared/ui/Screen';
import { focusRing } from '@/shared/ui/styles';

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;
const BOTTOM_NAV_PADDING = 8;
const BOTTOM_INDICATOR_GAP = 4;

export function AppShell({ children }: { children: ReactNode }) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= layout.desktopBreakpoint;
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.root, isDesktop && styles.rootDesktop]}>
      {isDesktop ? (
        <>
          <Sidebar />
          <View style={styles.desktopMain}>
            <DesktopTopBar />
            <ContentTransition>{children}</ContentTransition>
          </View>
        </>
      ) : (
        <>
          <TopBar topInset={insets.top} />
          <ContentTransition>{children}</ContentTransition>
          <BottomNav bottomInset={insets.bottom} />
        </>
      )}
    </View>
  );
}

function ContentTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { reduceMotion } = useReduceMotion();
  const [opacity] = useState(() => new Animated.Value(1));
  const previousPathRef = useRef(pathname);

  useIsomorphicLayoutEffect(() => {
    if (previousPathRef.current === pathname) {
      if (reduceMotion) {
        opacity.stopAnimation();
        opacity.setValue(1);
      }
      return;
    }

    previousPathRef.current = pathname;
    if (reduceMotion) {
      opacity.stopAnimation();
      opacity.setValue(1);
      return;
    }

    opacity.setValue(0);
    const animation = Animated.timing(opacity, {
      toValue: 1,
      duration: motion.base,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [opacity, pathname, reduceMotion]);

  return (
    <Animated.View testID="content-transition" style={[styles.content, { opacity }]}>
      {children}
    </Animated.View>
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
  const { reduceMotion } = useReduceMotion();
  const activeIndex = Math.max(
    0,
    bottomNavItems.findIndex((item) => isNavActive(pathname, item.href)),
  );
  const [trackWidth, setTrackWidth] = useState(0);
  const [indicator] = useState(() => new Animated.Value(activeIndex));
  const previousIndexRef = useRef(activeIndex);
  const tabCount = bottomNavItems.length;
  const tabWidth = trackWidth > 0 ? (trackWidth - BOTTOM_NAV_PADDING * 2) / tabCount : 0;
  const indicatorWidth = Math.max(0, tabWidth - BOTTOM_INDICATOR_GAP * 2);

  useEffect(() => {
    if (previousIndexRef.current === activeIndex) {
      if (reduceMotion) {
        indicator.stopAnimation();
        indicator.setValue(activeIndex);
      }
      return;
    }

    previousIndexRef.current = activeIndex;
    if (reduceMotion) {
      indicator.stopAnimation();
      indicator.setValue(activeIndex);
      return;
    }

    const animation = Animated.timing(indicator, {
      toValue: activeIndex,
      duration: motion.slow,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [activeIndex, indicator, reduceMotion]);

  const indicatorTranslateX = indicator.interpolate({
    inputRange: [0, Math.max(1, tabCount - 1)],
    outputRange: [0, Math.max(0, tabCount - 1) * tabWidth],
  });
  const indicatorLeft = BOTTOM_NAV_PADDING + BOTTOM_INDICATOR_GAP + activeIndex * tabWidth;

  return (
    <View
      style={[styles.bottomBar, { paddingBottom: bottomInset }]}
      accessibilityRole="tablist"
      accessibilityLabel={t('nav.bottomMenu')}
      testID="bottom-nav"
    >
      <View
        style={styles.bottomItems}
        onLayout={(event) => {
          const next = event.nativeEvent.layout.width;
          setTrackWidth((current) => (Math.abs(current - next) < 0.5 ? current : next));
        }}
      >
        {trackWidth > 0 ? (
          reduceMotion ? (
            <View
              pointerEvents="none"
              testID="bottom-nav-indicator"
              style={[styles.bottomIndicator, { width: indicatorWidth, left: indicatorLeft }]}
            />
          ) : (
            <Animated.View
              pointerEvents="none"
              testID="bottom-nav-indicator"
              style={[
                styles.bottomIndicator,
                {
                  width: indicatorWidth,
                  left: BOTTOM_NAV_PADDING + BOTTOM_INDICATOR_GAP,
                  transform: [{ translateX: indicatorTranslateX }],
                },
              ]}
            />
          )
        ) : null}

        {bottomNavItems.map((item) => (
          <BottomNavItem
            key={item.key}
            item={item}
            active={isNavActive(pathname, item.href)}
            label={t(`nav.${item.key}`)}
            onPress={() => router.navigate(item.href)}
          />
        ))}
      </View>
    </View>
  );
}

function BottomNavItem({
  item,
  active,
  label,
  onPress,
}: {
  item: NavItem;
  active: boolean;
  label: string;
  onPress: () => void;
}) {
  const { reduceMotion } = useReduceMotion();
  const [activeAnim] = useState(() => new Animated.Value(active ? 1 : 0));

  useEffect(() => {
    if (reduceMotion) {
      activeAnim.stopAnimation();
      activeAnim.setValue(active ? 1 : 0);
      return;
    }
    const animation = Animated.timing(activeAnim, {
      toValue: active ? 1 : 0,
      duration: motion.base,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [active, activeAnim, reduceMotion]);

  const iconScale = activeAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.1],
  });
  const iconTranslateY = activeAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -2],
  });

  return (
    <Pressable
      testID={`bottom-nav-${item.key}`}
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      aria-selected={active}
      motionScale={0.95}
      style={({ pressed }) => [styles.bottomItem, pressed && styles.pressedBg]}
    >
      <Animated.View style={{ transform: [{ scale: iconScale }, { translateY: iconTranslateY }] }}>
        <Icon
          name={item.icon}
          size={22}
          color={active ? colors.primary : colors.textDim}
          strokeWidth={active ? 2.2 : 1.8}
        />
      </Animated.View>
      <AppText
        style={[
          styles.bottomLabel,
          { color: active ? colors.primary : colors.textDim },
          webTransition(['color'], motion.base),
        ]}
        numberOfLines={1}
      >
        {label}
      </AppText>
    </Pressable>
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
  desktopMain: {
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
    position: 'relative',
    height: layout.mobileNavHeight,
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingHorizontal: BOTTOM_NAV_PADDING,
    paddingTop: 6,
  },
  bottomIndicator: {
    position: 'absolute',
    top: 10,
    height: 46,
    borderRadius: 14,
    backgroundColor: colors.limeSurface,
    borderWidth: 1,
    borderColor: 'rgba(216, 251, 103, 0.22)',
  },
  bottomItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 48,
    borderRadius: radii.sm,
    zIndex: 1,
  },
  bottomLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    lineHeight: 13,
  },
});
