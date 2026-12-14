import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, fonts, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Icon } from '@/shared/ui/Icon';

export function PresetPanel({
  count,
  onChoose,
  onCreate,
}: {
  count: number;
  onChoose: () => void;
  onCreate: () => void;
}) {
  const { t } = useI18n();

  return (
    <View style={styles.panel}>
      <View style={styles.header}>
        <AppText style={styles.title}>{t('training.presets.title')}</AppText>
        <View style={styles.badge}>
          <AppText style={styles.badgeText}>
            {t('training.presets.savedCount', { count })}
          </AppText>
        </View>
      </View>

      <View style={styles.actions}>
        <Button
          label={t('training.presets.choose')}
          variant="secondary"
          onPress={onChoose}
          style={styles.button}
        />
        <Button
          label={t('training.presets.create')}
          onPress={onCreate}
          icon={<Icon name="plus" size={16} color={colors.onPrimary} strokeWidth={2.4} />}
          style={styles.button}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: 14,
    padding: spacing.md,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(216, 251, 103, 0.16)',
    backgroundColor: colors.limeSurfaceSoft,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  title: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 16,
    lineHeight: 21,
    color: colors.text,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.limeSurface,
  },
  badgeText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    lineHeight: 14,
    color: colors.primary,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  button: {
    flex: 1,
  },
});
