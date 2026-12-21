import { useRouter } from 'expo-router';
import { Icon } from '@/shared/ui/Icon';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { EmptyState } from '@/shared/ui/EmptyState';
import { Logo } from '@/shared/ui/Logo';

export default function NotFoundScreen() {
  const { t } = useI18n();
  const router = useRouter();

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <View style={styles.inner}>
        <Logo size={36} wordmarkSize={28} />
        <EmptyState
          icon={<Icon name="compass" size={28} color={colors.primary} strokeWidth={2} />}
          title={t('notFound.title')}
          body={t('notFound.body')}
          actionLabel={t('notFound.action')}
          onAction={() => router.replace('/')}
        />
        <AppText variant="tiny" align="center">
          Physiq
        </AppText>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  inner: {
    flex: 1,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    justifyContent: 'center',
    gap: spacing.xl,
    padding: spacing.lg,
  },
});
