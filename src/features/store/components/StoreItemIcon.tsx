import { createElement } from 'react';
import { Frame, Gem, Image, Palette, Sticker, Wallpaper, Zap } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import type { StoreItem } from '../store';
import { storeSku } from '../lib/storePresentation';
import { storeColors } from '../lib/storeTheme';

type StoreIcon = typeof Zap;

const decorationIcons: Record<string, StoreIcon> = {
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

export function storeItemIcon(item: Pick<StoreItem, 'sku' | 'kind'>): StoreIcon {
  if (item.kind === 'power_up') return Zap;
  return decorationIcons[storeSku(item)] ?? Gem;
}

export function StoreItemIcon({
  item,
  size = 32,
}: {
  item: Pick<StoreItem, 'sku' | 'kind' | 'rarity'>;
  size?: number;
}) {
  const tint = tints[item.rarity];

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
      {createElement(storeItemIcon(item), {
        size: Math.round(size * 0.5),
        color: tint.foreground,
        strokeWidth: 2,
      })}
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
