import { UsersRound } from 'lucide-react-native';

import { colors } from '@/shared/theme/tokens';
import { FeaturePlaceholder } from '@/shared/ui/FeaturePlaceholder';

export default function SocialScreen() {
  return (
    <FeaturePlaceholder
      module="social"
      icon={<UsersRound size={30} color={colors.accentSoft} strokeWidth={2} />}
    />
  );
}
