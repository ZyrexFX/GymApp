import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Icon } from '@/shared/ui/Icon';

export function ProfilePrivacyCard({
  note,
  viewLabel,
  onView,
}: {
  note: string;
  viewLabel: string;
  onView: () => void;
}) {
  const { t } = useI18n();

  return (
    <Card tone="sunken" style={styles.card}>
      <View style={styles.head}>
        <Icon name="shield-check" size={18} color={colors.accent} strokeWidth={2} />
        <AppText variant="smallStrong">{t('settings.privacy.title')}</AppText>
      </View>
      <AppText variant="tiny" style={styles.body}>
        {note}
      </AppText>
      <Button label={viewLabel} variant="secondary" size="sm" onPress={onView} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  body: {
    color: colors.textMuted,
    lineHeight: 19,
  },
});
