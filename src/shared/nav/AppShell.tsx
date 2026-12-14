import { usePathname, useRouter } from 'expo-router';
import { Flame, Settings as SettingsIcon } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/shared/auth/AuthProvider';
import { useI18n } from '@/shared/i18n/I18nProvider';
import {
  bottomNavItems,
  isNavActive,
  navGroups,
  navItems,
  type NavItem,
} from '@/shared/nav/nav-items';
import { colors, layout, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Avatar } from '@/shared/ui/Avatar';
import { Badge } from '@/shared/ui/Badge';
import { Logo } from '@/shared/ui/Logo';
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
          <View style={styles.content}>{children}</View>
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
        <Logo size={34} wordmarkSize={26} />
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
        <Badge label={t('nav.foundation')} tone="neutral" />
        <View style={styles.userCard}>
          <Avatar
            name={profile?.display_name ?? profile?.username ?? 'GymApp'}
            size={38}
            ringColor={colors.borderStrong}
          />
          <View style={styles.userText}>
            <AppText variant="smallStrong" numberOfLines={1}>
              {profile?.display_name ?? profile?.username ?? t('profile.title')}
            </AppText>
            <AppText variant="tiny" numberOfLines={1}>
              {profile ? `@${profile.username}` : ''}
            </AppText>
          </View>
          <Pressable
            onPress={() => router.navigate('/settings')}
            accessibilityRole="link"
            accessibilityLabel={t('nav.settings')}
            style={({ pressed }) => [
              styles.iconButton,
              pressed && styles.pressedBg,
            ]}
          >
            <SettingsIcon size={19} color={colors.textMuted} strokeWidth={2} />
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
  const Icon = item.icon;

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
        size={20}
        color={active ? colors.primary : colors.textDim}
        strokeWidth={active ? 2.4 : 2}
      />
      <AppText
        variant="smallStrong"
        style={[
          styles.sidebarLabel,
          active ? { color: colors.text } : { color: colors.textMuted },
        ]}
      >
        {t(`nav.${item.key}`)}
      </AppText>
      {active ? <View style={styles.activeDot} /> : null}
    </Pressable>
  );
}

function TopBar({ topInset }: { topInset: number }) {
  const { profile } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const { width } = useWindowDimensions();

  return (
    <View style={[styles.topBar, { paddingTop: topInset }]}>
      <View style={styles.topBarInner}>
        <Pressable
          onPress={() => router.navigate('/')}
          accessibilityRole="link"
          accessibilityLabel={t('nav.home')}
          style={styles.brand}
        >
          <Logo size={28} wordmarkSize={22} />
        </Pressable>

        <View style={styles.topActions}>
          {width >= 360 ? (
            <View style={styles.streakChip}>
              <Flame size={14} color={colors.primary} strokeWidth={2.2} />
              <AppText variant="tiny" style={styles.streakText}>
                0
              </AppText>
            </View>
          ) : null}
          <Pressable
            onPress={() => router.navigate('/settings')}
            accessibilityRole="link"
            accessibilityLabel={t('nav.settings')}
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressedBg]}
          >
            <SettingsIcon size={20} color={colors.textMuted} strokeWidth={2} />
          </Pressable>
          <Pressable
            onPress={() => router.navigate('/profile')}
            accessibilityRole="link"
            accessibilityLabel={t('nav.profile')}
            style={({ pressed }) => [styles.avatarButton, pressed && styles.pressedBg]}
          >
            <Avatar
              name={profile?.display_name ?? profile?.username ?? 'GymApp'}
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
          const Icon = item.icon;
          return (
            <Pressable
              key={item.key}
              onPress={() => router.navigate(item.href)}
              accessibilityRole="tab"
              accessibilityLabel={t(`nav.${item.key}`)}
              accessibilityState={{ selected: active }}
              style={({ pressed }) => [
                styles.bottomItem,
                pressed && styles.pressedBg,
              ]}
            >
              {active ? <View style={styles.bottomIndicator} /> : null}
              <Icon
                size={22}
                color={active ? colors.primary : colors.textDim}
                strokeWidth={active ? 2.4 : 2}
              />
              <Text
                style={[
                  styles.bottomLabel,
                  { color: active ? colors.text : colors.textDim },
                ]}
                numberOfLines={1}
              >
                {t(`nav.${item.key}`)}
              </Text>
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
    borderRightColor: colors.border,
    backgroundColor: colors.bgDeep,
    paddingHorizontal: spacing.md,
  },
  brand: {
    alignSelf: 'flex-start',
    paddingVertical: 6,
    borderRadius: radii.sm,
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
    fontSize: 11,
    letterSpacing: 1.6,
  },
  groupItems: {
    gap: 2,
  },
  sidebarItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 46,
    paddingHorizontal: 12,
    borderRadius: radii.sm,
  },
  sidebarItemActive: {
    backgroundColor: colors.surfaceSunken,
  },
  sidebarLabel: {
    flex: 1,
  },
  activeDot: {
    width: 6,
    height: 6,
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
    borderTopColor: colors.border,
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
  topBar: {
    backgroundColor: colors.bgDeep,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  topBarInner: {
    height: layout.topBarHeight,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  streakChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    height: 30,
    borderRadius: radii.pill,
    backgroundColor: '#3A2C22',
    borderWidth: 1,
    borderColor: 'rgba(249, 115, 22, 0.35)',
    marginRight: 2,
  },
  streakText: {
    color: colors.primarySoft,
    fontFamily: 'Barlow_600SemiBold',
  },
  avatarButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
  },
  bottomBar: {
    backgroundColor: colors.bgDeep,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  bottomItems: {
    height: layout.mobileNavHeight,
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingHorizontal: 4,
  },
  bottomItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    minHeight: 48,
    borderRadius: radii.sm,
    position: 'relative',
  },
  bottomIndicator: {
    position: 'absolute',
    top: 0,
    width: 26,
    height: 2,
    borderRadius: 1,
    backgroundColor: colors.primary,
  },
  bottomLabel: {
    fontFamily: 'Barlow_500Medium',
    fontSize: 11,
    lineHeight: 14,
  },
});
