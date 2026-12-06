import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Polygon } from 'react-native-svg';

import { colors } from '@/shared/theme/tokens';
import { AppText } from './AppText';

export function LogoMark({
  size = 32,
  color = colors.primary,
  dotColor = colors.text,
}: {
  size?: number;
  color?: string;
  dotColor?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Polygon
        points="20,3 34.7,11.5 34.7,28.5 20,37 5.3,28.5 5.3,11.5"
        fill={colors.bgDeep}
        stroke={color}
        strokeWidth={2.6}
        strokeLinejoin="round"
      />
      <Path
        d="M12.5 18.5 L20 14 L27.5 21.5"
        fill="none"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx="12.5" cy="18.5" r="3.1" fill={dotColor} />
      <Circle cx="20" cy="14" r="3.1" fill={color} />
      <Circle cx="27.5" cy="21.5" r="3.1" fill={dotColor} />
      <Path
        d="M14.5 27 L27 27"
        stroke={colors.textDim}
        strokeWidth={1.6}
        strokeLinecap="round"
        opacity={0.6}
      />
    </Svg>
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
  return (
    <View style={styles.row} accessibilityRole="header">
      <LogoMark size={size} />
      {showWordmark ? (
        <AppText
          variant="h3"
          style={[styles.wordmark, { fontSize: wordmarkSize, lineHeight: wordmarkSize + 2 }]}
        >
          GYM<AppText variant="h3" tone="primary" style={{ fontSize: wordmarkSize, lineHeight: wordmarkSize + 2 }}>APP</AppText>
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  wordmark: {
    fontFamily: 'BarlowCondensed_800ExtraBold',
    letterSpacing: 1.2,
  },
});
