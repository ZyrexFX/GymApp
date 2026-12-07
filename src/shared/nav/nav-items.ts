import {
  Dumbbell,
  Gamepad2,
  House,
  Settings,
  Store,
  Trophy,
  UserRound,
  UsersRound,
  Utensils,
  type LucideIcon,
} from 'lucide-react-native';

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
  icon: LucideIcon;
  group: 'main' | 'play' | 'you';
};

export const navItems: NavItem[] = [
  { key: 'home', href: '/', icon: House, group: 'main' },
  { key: 'training', href: '/training', icon: Dumbbell, group: 'main' },
  { key: 'nutrition', href: '/nutrition', icon: Utensils, group: 'main' },
  { key: 'social', href: '/social', icon: UsersRound, group: 'main' },
  { key: 'rank', href: '/rank', icon: Trophy, group: 'play' },
  { key: 'game', href: '/game', icon: Gamepad2, group: 'play' },
  { key: 'store', href: '/store', icon: Store, group: 'play' },
  { key: 'profile', href: '/profile', icon: UserRound, group: 'you' },
  { key: 'settings', href: '/settings', icon: Settings, group: 'you' },
];

export const bottomNavItems: NavItem[] = navItems.filter((item) =>
  ['home', 'training', 'nutrition', 'social', 'game'].includes(item.key),
);

export const navGroups: { key: NavItem['group']; labelKey: string }[] = [
  { key: 'main', labelKey: 'nav.mainMenu' },
  { key: 'play', labelKey: 'nav.game' },
  { key: 'you', labelKey: 'nav.profile' },
];

export function isNavActive(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/';
  if (href === '/training') {
    return pathname === '/training' || pathname.startsWith('/workout');
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}
