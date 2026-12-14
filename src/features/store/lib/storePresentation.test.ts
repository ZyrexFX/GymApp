import { expect, test } from 'vitest';

import { formatCountdown, shortfall, splitRows, storeSku } from './storePresentation';

test('countdown reads as HH:MM:SS and clamps expired deadlines', () => {
  const now = Date.parse('2026-12-11T08:00:00Z');
  expect(formatCountdown('2026-12-11T22:19:00Z', now)).toBe('14:19:00');
  expect(formatCountdown('2026-12-11T07:59:59Z', now)).toBe('00:00:00');
  expect(formatCountdown('not-a-date', now)).toBe('00:00:00');
});

test('shortfall never goes below zero', () => {
  expect(shortfall(900, 420)).toBe(480);
  expect(shortfall(80, 420)).toBe(0);
  expect(shortfall(Number.NaN, 420)).toBe(0);
});

test('store SKU keeps the item name and drops only the rarity suffix', () => {
  expect(storeSku({ sku: 'quest_reroll_rare' })).toBe('quest_reroll');
  expect(storeSku({ sku: 'frame_epic' })).toBe('frame');
  expect(storeSku({ sku: 'streak_shield' })).toBe('streak_shield');
});

test('splitRows keeps the last row short so cards stay equal width', () => {
  expect(splitRows(['a', 'b', 'c', 'd', 'e'], 4)).toEqual([['a', 'b', 'c', 'd'], ['e']]);
  expect(splitRows([], 4)).toEqual([]);
});
