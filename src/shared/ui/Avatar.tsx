import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { colors } from '@/shared/theme/tokens';
import { AppText } from './AppText';

function initials(name: string): string {
  const cleaned = name.trim().replace(/[^a-zA-Z0-9 ]/g, ' ');
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'GA';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function Avatar({
  name,
  uri,
  size = 48,
  ringColor,
  accessibilityLabel,
}: {
  name: string;
  uri?: string | null;
  size?: number;
  ringColor?: string;
  accessibilityLabel?: string;
}) {
  return (
    <View
      accessible={Boolean(accessibilityLabel)}
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.base,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: ringColor ?? colors.border,
        },
      ]}
    >
      {uri ? (
        <Image
          source={{ uri }}
          style={{ width: size, height: size }}
          contentFit="cover"
          transition={150}
        />
      ) : (
        <AppText
          style={{
            fontFamily: 'BarlowCondensed_700Bold',
            fontSize: size * 0.36,
            lineHeight: size * 0.4,
            color: colors.primarySoft,
          }}
        >
          {initials(name)}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: colors.surfaceRaised,
    borderWidth: 2,
  },
});
