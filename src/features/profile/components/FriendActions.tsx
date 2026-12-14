import { StyleSheet, View } from 'react-native';
import { UserPlus } from 'lucide-react-native';

import type { FriendActionsProps } from '@/contracts';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';

/**
 * STUB fondasi. Dev A mengganti isi komponen ini di feat/a-friends,
 * Dev B memasangnya di /u/[id].
 */
export function FriendActions({ userId }: FriendActionsProps) {
  const { t } = useI18n();

  return (
    <Card padding="md" style={styles.card}>
      <View style={styles.text}>
        <AppText variant="smallStrong">{t('profile.friendActions')}</AppText>
        <AppText variant="tiny">{t('profile.friendStub')}</AppText>
      </View>
      <Button
        label={t('profile.addFriend')}
        variant="secondary"
        size="sm"
        icon={<UserPlus size={17} color={colors.textMuted} strokeWidth={2} />}
        disabled
        accessibilityHint={t('profile.friendStub')}
        testID={`friend-actions-${userId}`}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  text: {
    flex: 1,
    gap: 2,
    minWidth: 180,
  },
});
