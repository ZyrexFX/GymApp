import { StyleSheet, View } from 'react-native';

import { colors, fonts } from '@/shared/theme/tokens';
import { AppText } from './AppText';
import { Icon } from './Icon';

export function LogoMark({ size = 30, color = colors.primary }: { size?: number; color?: string }) {
  return <Icon name="zap" size={size} color={color} strokeWidth={2.2} />;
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
          Gym<AppText style={[styles.wordmark, { fontSize: wordmarkSize, lineHeight: wordmarkSize + 2 }]}>App</AppText>
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  wordmark: {
    fontFamily: fonts.display,
    letterSpacing: -0.4,
    color: colors.text,
  },
});
