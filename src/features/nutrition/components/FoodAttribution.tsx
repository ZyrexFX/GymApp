import { Linking, StyleSheet, View } from 'react-native';

import { Icon } from '@/shared/ui/Icon';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';

const USDA_URL = 'https://fdc.nal.usda.gov/';
const RECIPE_URL = 'https://data.mendeley.com/datasets/8b4ztns76h/3';
const OPEN_FOOD_FACTS_URL = 'https://world.openfoodfacts.org/';
const FATSECRET_URL = 'https://platform.fatsecret.com/';

function open(url: string) {
  void Linking.openURL(url).catch(() => undefined);
}

export function FoodAttribution() {
  const { t } = useI18n();

  return (
    <Card tone="sunken" style={styles.card}>
      <View style={styles.head}>
        <Icon name="info" size={18} color={colors.primary} strokeWidth={2} />
        <AppText variant="smallStrong">{t('nutrition.attributionTitle')}</AppText>
      </View>

      <View style={styles.lines}>
        <AppText variant="tiny">• {t('nutrition.attributionUsda')}</AppText>
        <AppText variant="tiny">• {t('nutrition.attributionRecipe')}</AppText>
        <AppText variant="tiny">• {t('nutrition.attributionOpenFoodFacts')}</AppText>
        <AppText variant="tiny">• {t('nutrition.attributionFatSecret')}</AppText>
        <AppText variant="tiny">{t('nutrition.attributionNote')}</AppText>
        <AppText variant="tiny">{t('nutrition.attributionChanges')}</AppText>
      </View>

      <View style={styles.links}>
        <Button
          label={t('nutrition.openUsda')}
          variant="secondary"
          size="sm"
          icon={<Icon name="external-link" size={14} color={colors.text} strokeWidth={2} />}
          onPress={() => open(USDA_URL)}
        />
        <Button
          label={t('nutrition.openRecipe')}
          variant="secondary"
          size="sm"
          icon={<Icon name="external-link" size={14} color={colors.text} strokeWidth={2} />}
          onPress={() => open(RECIPE_URL)}
        />
        <Button
          label={t('nutrition.openOpenFoodFacts')}
          variant="secondary"
          size="sm"
          icon={<Icon name="external-link" size={14} color={colors.text} strokeWidth={2} />}
          onPress={() => open(OPEN_FOOD_FACTS_URL)}
        />
        <Button
          label={t('nutrition.openFatSecret')}
          variant="secondary"
          size="sm"
          icon={<Icon name="external-link" size={14} color={colors.text} strokeWidth={2} />}
          onPress={() => open(FATSECRET_URL)}
        />
      </View>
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
    gap: spacing.xs,
  },
  lines: {
    gap: 6,
  },
  links: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
});
