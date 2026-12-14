import { Store as StoreIcon } from 'lucide-react-native';

import { colors } from '@/shared/theme/tokens';
import { FeaturePlaceholder } from '@/shared/ui/FeaturePlaceholder';

export default function StoreScreen() {
  return (
    <FeaturePlaceholder
      module="store"
      icon={<StoreIcon size={30} color={colors.warning} strokeWidth={2} />}
    />
  );
}
