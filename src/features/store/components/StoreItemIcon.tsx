import { createElement } from 'react';
import { Frame, Gem, Image, Palette, Sticker, Wallpaper } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/shared/ui/Icon';
import type { StoreItem } from '../store';
import { storeSku } from '../lib/storePresentation';
import { storeColors } from '../lib/storeTheme';

type LucideIcon = typeof Gem;

const powerUpIcons: Record<string, IconName> = {
  exp_boost: 'item-exp-boost',
  quest_reroll: 'item-quest-reroll',
  streak_shield: 'item-streak-shield',
};

const decorationIcons: Record<string, LucideIcon> = {
  frame: Frame,
  banner: Image,
  sticker: Sticker,
  name_color: Palette,
  background: Wallpaper,
};

const tints = {
  common: { background: storeColors.commonTile, foreground: storeColors.commonIcon },
  rare: { background: storeColors.rareTile, foreground: storeColors.rareIcon },
  epic: { background: storeColors.epicTile, foreground: storeColors.epicIcon },
} as const;

export function StoreItemIcon({
  item,
  size = 32,
}: {
  item: Pick<StoreItem, 'sku' | 'kind' | 'rarity'>;
  size?: number;
}) {
  const tint = tints[item.rarity];
  const sku = storeSku(item);
  const glyph = item.kind === 'power_up' ? (powerUpIcons[sku] ?? 'zap') : null;
  const Decoration = decorationIcons[sku] ?? Gem;
  const iconSize = Math.round(size * 0.5);

  return (
    <View
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.26),
          backgroundColor: tint.background,
        },
      ]}
    >
      {glyph ? (
        <Icon name={glyph} size={iconSize} color={tint.foreground} strokeWidth={2} />
      ) : (
        createElement(Decoration, {
          size: iconSize,
          color: tint.foreground,
          strokeWidth: 2,
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
