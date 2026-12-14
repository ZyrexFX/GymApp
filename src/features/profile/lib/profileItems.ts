import { colors } from '@/shared/theme/tokens';
import { achievementName } from '../i18n/achievements';
import en from '../i18n/en.json';
import id from '../i18n/id.json';

export type ProfileItem = {
  kind: string;
  item: string;
};

export type CosmeticSlot =
  | 'title'
  | 'frame'
  | 'banner'
  | 'name_color'
  | 'background'
  | 'sticker_1'
  | 'sticker_2'
  | 'sticker_3';

export type AchievementSlot =
  | 'achievement_1'
  | 'achievement_2'
  | 'achievement_3'
  | 'achievement_4'
  | 'achievement_5'
  | 'achievement_6';

export type ProfileSlot = CosmeticSlot | AchievementSlot;

export type AchievementState = 'available' | 'equipped' | 'in-other-slot' | 'not-earned';

export const cosmeticSlots: CosmeticSlot[] = [
  'title',
  'frame',
  'banner',
  'name_color',
  'background',
  'sticker_1',
  'sticker_2',
  'sticker_3',
];

export const achievementSlots: AchievementSlot[] = [
  'achievement_1',
  'achievement_2',
  'achievement_3',
  'achievement_4',
  'achievement_5',
  'achievement_6',
];

const copy = { en, id };

const rarityPattern = /_(common|rare|epic)$/;

const skillTitles: Record<string, string> = {
  skill_strength: 'Ironclad',
  skill_endurance: 'Marathoner',
  skill_nutrition: 'Macro Master',
  skill_discipline: 'Unbroken',
};

// Aturan nyata di supabase/migrations/20261207090200_b_quest_streak.sql.
// Tidak ada RPC untuk tabel ini, jadi nilai kebijakan disalin ke UI.
export const STREAK_PROTEIN_MILESTONES: ReadonlyArray<{ days: number; amount: number }> = [
  { days: 7, amount: 50 },
  { days: 30, amount: 200 },
  { days: 100, amount: 500 },
];

export function slotKind(slot: ProfileSlot): string {
  if (slot.startsWith('sticker_')) return 'sticker';
  if (slot.startsWith('achievement_')) return 'achievement';
  return slot;
}

export function itemsForSlot(items: ProfileItem[], slot: ProfileSlot): ProfileItem[] {
  const kind = slotKind(slot);
  return items.filter((item) => item.kind === kind);
}

export function ownedDecorationCount(items: ProfileItem[]): number {
  const unique = new Set(
    items
      .filter(({ kind }) => kind !== 'achievement')
      .map(({ kind, item }) => `${kind}:${item}`),
  );
  return unique.size;
}

function capitalize(value: string): string {
  return value.charAt(0).toLocaleUpperCase('id') + value.slice(1);
}

function rarityOf(item: string): 'common' | 'rare' | 'epic' | null {
  const match = rarityPattern.exec(item);
  return match ? (match[1] as 'common' | 'rare' | 'epic') : null;
}

export function itemLabel(kind: string, item: string, locale: 'id' | 'en'): string {
  if (kind === 'achievement') return achievementName(item, locale);

  if (item.startsWith('skill_')) {
    const title = skillTitles[item];
    if (!title) return item;
    if (kind === 'title') return title;
    if (kind === 'frame') {
      return copy[locale].items.skillFrame.replace('{title}', title);
    }
    return item;
  }

  const rarity = rarityOf(item);
  if (!rarity) return item;

  const kindLabel = copy[locale].items.kind[kind as keyof typeof copy.en.items.kind];
  if (!kindLabel) return item;

  const rarityLabel = copy[locale].items.rarity[rarity];

  // Indonesia menaruh jenis di depan, jadi jenisnya perlu huruf kapital
  // sementara rarity tetap huruf kecil.
  if (locale === 'id') {
    return copy[locale].items.label
      .replace('{rarity}', rarityLabel.toLocaleLowerCase('id'))
      .replace('{kind}', capitalize(kindLabel));
  }

  return copy[locale].items.label
    .replace('{rarity}', rarityLabel)
    .replace('{kind}', kindLabel);
}

export function achievementState(
  key: string,
  items: ProfileItem[],
  cosmetics: Record<string, string>,
  slot: AchievementSlot,
): AchievementState {
  const earned = items.some((item) => item.kind === 'achievement' && item.item === key);
  if (!earned) return 'not-earned';
  if (cosmetics[slot] === key) return 'equipped';

  const usedElsewhere = achievementSlots.some(
    (other) => other !== slot && cosmetics[other] === key,
  );
  return usedElsewhere ? 'in-other-slot' : 'available';
}

const tierColors: Record<string, string> = {
  Unranked: colors.textDim,
  Iron: colors.textMuted,
  Bronze: '#D9A06B',
  Silver: '#CBD5E1',
  Gold: colors.primary,
  Platinum: '#7DD3FC',
  Diamond: '#A5B4FC',
  Elite: colors.accentSoft,
};

/** Warna tier yang sama dengan ProfileCard, termasuk fallback untuk tier tak dikenal. */
export function tierAccent(tier: string | null): string {
  return (tier && tierColors[tier]) || colors.textDim;
}

export function cosmeticAccent(item?: string | null): string | undefined {
  if (!item) return undefined;
  if (item.endsWith('_epic')) return colors.accentSoft;
  if (item.endsWith('_rare')) return '#7DD3FC';
  if (item.endsWith('_common')) return colors.primary;
  return undefined;
}
