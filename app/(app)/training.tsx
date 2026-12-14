import { Dumbbell } from 'lucide-react-native';

import { WeightPanel } from '@/features/training/components/WeightPanel';
import { useBodyWeight } from '@/features/training/hooks/useBodyWeight';
import { colors } from '@/shared/theme/tokens';
import { FeaturePlaceholder } from '@/shared/ui/FeaturePlaceholder';

export default function TrainingScreen() {
  const weight = useBodyWeight();

  return (
    <FeaturePlaceholder
      module="training"
      icon={<Dumbbell size={30} color={colors.primary} strokeWidth={2} />}
    >
      <WeightPanel weight={weight} />
    </FeaturePlaceholder>
  );
}
