import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { useAnimatedNumber } from '@/shared/motion/useAnimatedNumber';
import { colors } from '@/shared/theme/tokens';

/**
 * Cincin progres kalori. Nilai 0..1; kelebihan target tetap digambar penuh
 * supaya cincin tidak pernah berputar balik. Isi cincin dianimasikan dari 0
 * saat pertama tampil dan bertransisi halus saat target berubah.
 */
export function CalorieRing({
  value,
  size = 104,
  strokeWidth = 11,
  label,
  testID,
}: {
  value: number;
  size?: number;
  strokeWidth?: number;
  label: string;
  testID?: string;
}) {
  const target = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  const shown = useAnimatedNumber(target, { decimals: 4 });
  const clamped = Math.max(0, Math.min(1, shown));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  return (
    <View
      testID={testID}
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(target * 100) }}
      style={[styles.wrap, { width: size, height: size }]}
    >
      <Svg width={size} height={size} style={styles.ring}>
        <Circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={colors.surfaceRaised}
          strokeWidth={strokeWidth}
        />
        <Circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={colors.primary}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={circumference * (1 - clamped)}
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    transform: [{ rotate: '-90deg' }],
  },
});
