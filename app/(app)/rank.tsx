import { Trophy } from 'lucide-react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Card } from '@/shared/ui/Card';
import { FeaturePlaceholder } from '@/shared/ui/FeaturePlaceholder';

export default function RankScreen() {
  const { t } = useI18n();

  return (
    <FeaturePlaceholder
      module="rank"
      icon={<Trophy size={30} color={colors.primarySoft} strokeWidth={2} />}
    >
      <Card tone="sunken">
        <AppText variant="eyebrow">{t('rank.exampleTitle')}</AppText>
        <AppText variant="small" style={{ marginTop: 6 }}>
          {t('rank.example')}
        </AppText>
      </Card>
    </FeaturePlaceholder>
  );
}
