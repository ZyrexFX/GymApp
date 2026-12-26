import { describe, expect, it } from 'vitest';

import { iconDefinitions } from '@/shared/ui/icon-data';
import { rankGlyphIcon, rankLiftIcons, rankShieldIcon } from './rankIcons';

const tiers = ['Unranked', 'Iron', 'Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Elite'];

describe('rank icons', () => {
  it('maps every tier and division to a registered shield icon', () => {
    expect(rankShieldIcon('Unranked')).toBe('rank-unranked');
    expect(rankShieldIcon(null)).toBe('rank-unranked');
    expect(rankShieldIcon('Mythic')).toBe('rank-unranked');

    for (const tier of tiers) {
      const divisions = tier === 'Unranked' ? [1] : [1, 2, 3];
      for (const division of divisions) {
        const icon = rankShieldIcon(tier, division as 1 | 2 | 3);
        expect(icon in iconDefinitions).toBe(true);
      }
    }

    expect(rankShieldIcon('Gold', 2)).toBe('rank-gold-2');
    expect(rankShieldIcon('Gold', 3)).toBe('rank-gold-3');
  });

  it('maps tier glyphs and lifts to registered icons', () => {
    for (const tier of tiers) {
      expect(rankGlyphIcon(tier) in iconDefinitions).toBe(true);
    }
    expect(rankGlyphIcon('Diamond')).toBe('rank-icon-diamond');
    expect(rankGlyphIcon(null)).toBe('rank-unranked');

    for (const icon of Object.values(rankLiftIcons)) {
      expect(icon in iconDefinitions).toBe(true);
    }
  });

  it('keeps the 64px rank and protein viewBoxes instead of clipping to 24px', () => {
    expect(iconDefinitions['rank-gold-1'].viewBox).toBe('0 0 64 64');
    expect(iconDefinitions['rank-unranked'].viewBox).toBe('0 0 64 64');
    expect(iconDefinitions['currency-protein-sm'].viewBox).toBe('0 0 64 64');
    expect(iconDefinitions['currency-protein'].viewBox).toBe('0 0 64 64');
  });

  it('preserves the authored colors of uploaded SVG assets', () => {
    expect(iconDefinitions['rank-gold-1'].color).toBe('#EDBF52');
    expect(iconDefinitions['rank-silver-1'].color).toBe('#CBD3DF');
    expect(iconDefinitions['lift-bench'].color).toBe('#CBD3DF');
    expect(iconDefinitions['currency-protein-sm'].color).toBe('#5FD068');
    expect(iconDefinitions['tile-epic'].color).toBe('#BE85FF');
    expect(iconDefinitions['supp-whey-protein'].color).toBe('#F2B04A');
    expect('color' in iconDefinitions['alert-circle']).toBe(false);
  });
});
