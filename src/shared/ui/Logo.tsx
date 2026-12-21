import { Image, StyleSheet, View } from 'react-native';

import markDark from '@/shared/brand/logo/physiq-mark.svg';
import lockupDark from '@/shared/brand/logo/physiq-lockup-horizontal-dark.svg';
import { imageSource } from '@/shared/lib/asset';

const LOCKUP_RATIO = 218.3 / 64;

export function LogoMark({ size = 30 }: { size?: number; color?: string }) {
  return (
    <Image
      source={imageSource(markDark)}
      style={{ width: size, height: size }}
      resizeMode="contain"
      accessibilityIgnoresInvertColors
    />
  );
}

export function Logo({
  size = 30,
  showWordmark = true,
  wordmarkSize = 24,
}: {
  size?: number;
  showWordmark?: boolean;
  wordmarkSize?: number;
}) {
  if (!showWordmark) {
    return (
      <View style={styles.row}>
        <LogoMark size={size} />
      </View>
    );
  }

  // The lockup viewBox is 218.3 x 64; the capital height is half the lockup
  // height, so 1.45x the wordmark size keeps the visual cap height in line
  // with the previous text-based wordmark.
  const height = Math.round(wordmarkSize * 1.45);
  const width = Math.round(height * LOCKUP_RATIO);

  return (
    <View style={styles.row} accessibilityRole="header" accessibilityLabel="Physiq">
      <Image
        source={imageSource(lockupDark)}
        style={{ width, height }}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
