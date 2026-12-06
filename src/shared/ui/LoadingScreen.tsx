import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, spacing } from '@/shared/theme/tokens';
import { AppText } from './AppText';
import { Logo } from './Logo';

export function LoadingScreen({ message }: { message?: string }) {
  const { t } = useI18n();

  return (
    <View style={styles.container}>
      <Logo size={40} wordmarkSize={30} />
      <ActivityIndicator color={colors.primary} />
      <AppText variant="small" tone="dim">
        {message ?? t('common.loading')}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    backgroundColor: colors.bg,
    padding: spacing.lg,
  },
});
