import { useRouter } from 'expo-router';
import { Gamepad2 } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors } from '@/shared/theme/tokens';
import { Button } from '@/shared/ui/Button';
import { FeaturePlaceholder } from '@/shared/ui/FeaturePlaceholder';

export default function GameScreen() {
  const { t } = useI18n();
  const router = useRouter();

  return (
    <FeaturePlaceholder
      module="game"
      icon={<Gamepad2 size={30} color={colors.accent} strokeWidth={2} />}
      action={
        <View style={styles.actions}>
          <Button label={t('game.rankCta')} size="sm" onPress={() => router.push('/rank')} />
          <Button
            label={t('game.storeCta')}
            size="sm"
            variant="secondary"
            onPress={() => router.push('/store')}
          />
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
