import { Pressable, StyleSheet, View } from 'react-native';
import { useState } from 'react';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { focusRing } from '@/shared/ui/styles';

export function ProfileShortcuts({
  onOpenSkills,
  onOpenSettings,
}: {
  onOpenSkills: () => void;
  onOpenSettings: () => void;
}) {
  const { t } = useI18n();

  return (
    <View style={styles.row}>
      <Shortcut
        icon="gamepad"
        label={t('profile.shortcuts.skillTree')}
        onPress={onOpenSkills}
      />
      <Shortcut
        icon="settings"
        label={t('profile.shortcuts.settings')}
        onPress={onOpenSettings}
      />
    </View>
  );
}

function Shortcut({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  const [focused, setFocused] = useState(false);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.button,
        pressed && { backgroundColor: colors.limeSurfaceSoft },
        focused ? focusRing : null,
      ]}
    >
      <Icon name={icon} size={18} color={colors.primary} strokeWidth={2} />
      <AppText variant="smallStrong" tone="primary" numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  button: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: colors.limeSurface,
  },
});
