import { describe, expect, it } from 'vitest';

import {
  STREAK_PROTEIN_MILESTONES,
  achievementState,
  itemLabel,
  itemsForSlot,
  ownedDecorationCount,
  slotKind,
  tierAccent,
  type ProfileItem,
} from './profileItems';

const items: ProfileItem[] = [
  { kind: 'title', item: 'skill_strength' },
  { kind: 'title', item: 'skill_strength' },
  { kind: 'frame', item: 'frame_epic' },
  { kind: 'frame', item: 'skill_strength' },
  { kind: 'banner', item: 'banner_rare' },
  { kind: 'name_color', item: 'name_color_common' },
  { kind: 'sticker', item: 'sticker_epic' },
  { kind: 'achievement', item: 'first_session' },
  { kind: 'achievement', item: 'streak_7' },
];

describe('profile item labels', () => {
  it('labels store items from kind and rarity', () => {
    expect(itemLabel('frame', 'frame_rare', 'en')).toBe('Rare frame');
    expect(itemLabel('frame', 'frame_rare', 'id')).toBe('Frame langka');
  });

  it('labels skill frames and titles without raw codes', () => {
    expect(itemLabel('frame', 'skill_strength', 'en')).toBe('Ironclad frame');
    expect(itemLabel('frame', 'skill_strength', 'id')).toBe('Frame Ironclad');
    expect(itemLabel('title', 'skill_strength', 'en')).toBe('Ironclad');
  });

  it('labels achievements with the existing achievement names', () => {
    expect(itemLabel('achievement', 'first_session', 'en')).toBe('First Session');
    expect(itemLabel('achievement', 'first_session', 'id')).toBe('Langkah Pertama');
  });

  it('falls back to the raw item', () => {
    expect(itemLabel('title', 'Disciplined', 'en')).toBe('Disciplined');
    expect(itemLabel('mystery', 'mystery_item', 'en')).toBe('mystery_item');
  });
});

describe('profile item collection rules', () => {
  it('maps sticker and achievement slots to their item kinds', () => {
    expect(slotKind('sticker_3')).toBe('sticker');
    expect(slotKind('achievement_2')).toBe('achievement');
    expect(slotKind('frame')).toBe('frame');
  });

  it('filters items by slot kind', () => {
    expect(itemsForSlot(items, 'sticker_2')).toEqual([
      { kind: 'sticker', item: 'sticker_epic' },
    ]);
    expect(itemsForSlot(items, 'frame')).toEqual([
      { kind: 'frame', item: 'frame_epic' },
      { kind: 'frame', item: 'skill_strength' },
    ]);
  });

  it('counts unique non-achievement decorations', () => {
    expect(ownedDecorationCount(items)).toBe(6);
  });

  it('describes achievement availability', () => {
    expect(achievementState('first_session', items, {}, 'achievement_1')).toBe('available');
    expect(
      achievementState('first_session', items, { achievement_1: 'first_session' }, 'achievement_1'),
    ).toBe('equipped');
    expect(
      achievementState('first_session', items, { achievement_2: 'first_session' }, 'achievement_1'),
    ).toBe('in-other-slot');
    expect(achievementState('streak_30', items, {}, 'achievement_1')).toBe('not-earned');
  });

  it('colors known tiers and dims unknown ones', () => {
    expect(tierAccent('Gold')).toBe('#D8FB67');
    expect(tierAccent('Silver')).toBe('#CBD5E1');
    expect(tierAccent(null)).toBe('#7C837C');
    expect(tierAccent('Mythic')).toBe('#7C837C');
  });

  it('mirrors the real streak protein milestones', () => {
    expect(STREAK_PROTEIN_MILESTONES).toEqual([
      { days: 7, amount: 50 },
      { days: 30, amount: 200 },
      { days: 100, amount: 500 },
    ]);
  });
});
