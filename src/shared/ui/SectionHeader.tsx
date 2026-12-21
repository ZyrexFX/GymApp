import { StyleSheet, View } from 'react-native';
import { Icon } from '@/shared/ui/Icon';
import { useState } from 'react';

import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from './AppText';
import { Pressable } from './Pressable';
import { focusRing } from './styles';

export function SectionHeader({
  title,
  actionLabel,
  onAction,
  action,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  action?: React.ReactNode;
}) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.row}>
      <AppText variant="h3">{title}</AppText>
      {action}
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={({ pressed }) => [
            styles.action,
            pressed && { backgroundColor: colors.surfaceSunken },
            focused ? focusRing : null,
          ]}
        >
          <AppText variant="smallStrong" tone="primary">
            {actionLabel}
          </AppText>
          <Icon name="arrow-right" size={15} color={colors.primary} strokeWidth={2} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 44,
    paddingHorizontal: 8,
    marginRight: -8,
    borderRadius: radii.sm,
  },
});
