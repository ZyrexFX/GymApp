import type { IconName } from '@/shared/ui/Icon';

export type NavKey =
  | 'home'
  | 'training'
  | 'nutrition'
  | 'social'
  | 'rank'
  | 'game'
  | 'store'
  | 'profile'
  | 'settings';

export type NavItem = {
  key: NavKey;
  href: string;
  icon: IconName;
  group: 'main' | 'play' | 'you';
};

export const navItems: NavItem[] = [
  { key: 'home', href: '/', icon: 'home', group: 'main' },
  { key: 'training', href: '/training', icon: 'train', group: 'main' },
  { key: 'nutrition', href: '/nutrition', icon: 'food', group: 'main' },
  { key: 'social', href: '/social', icon: 'users', group: 'main' },
  { key: 'rank', href: '/rank', icon: 'rank', group: 'play' },
  { key: 'game', href: '/game', icon: 'gamepad', group: 'play' },
  { key: 'store', href: '/store', icon: 'store', group: 'play' },
  { key: 'profile', href: '/profile', icon: 'profile', group: 'you' },
  { key: 'settings', href: '/settings', icon: 'settings', group: 'you' },
];

export const bottomNavItems: NavItem[] = navItems.filter((item) =>
  ['home', 'training', 'nutrition', 'rank', 'store', 'profile'].includes(item.key),
);

export const navGroups: { key: NavItem['group']; labelKey: string }[] = [
  { key: 'main', labelKey: 'nav.mainMenu' },
  { key: 'play', labelKey: 'nav.game' },
  { key: 'you', labelKey: 'nav.profile' },
];

export function isNavActive(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/';
  if (href === '/training') {
    return (
      pathname === '/training' ||
      pathname.startsWith('/workout') ||
      pathname.startsWith('/play')
    );
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}
