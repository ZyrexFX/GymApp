import { Utensils } from 'lucide-react-native';

import { colors } from '@/shared/theme/tokens';
import { FeaturePlaceholder } from '@/shared/ui/FeaturePlaceholder';

export default function NutritionScreen() {
  return (
    <FeaturePlaceholder
      module="nutrition"
      icon={<Utensils size={30} color={colors.accent} strokeWidth={2} />}
    />
  );
}
