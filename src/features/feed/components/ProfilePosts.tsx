import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { spacing } from '@/shared/theme/tokens';
import { SectionHeader } from '@/shared/ui/SectionHeader';
import { FeedScreen } from './FeedScreen';

export function ProfilePosts({ userId, isSelf }: { userId: string; isSelf: boolean }) {
  const { t } = useI18n();

  return (
    <View style={styles.section}>
      <SectionHeader title={t('social.feed.profile.title')} />
      <FeedScreen authorId={userId} embedded allowComposer={isSelf} collapseAfter={3} />
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.sm,
  },
});
