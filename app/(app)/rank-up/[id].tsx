import { useLocalSearchParams } from 'expo-router';

import { RankUpTransitionScreen } from '@/features/training/components/RankUpTransitionScreen';

export default function RankUpPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RankUpTransitionScreen workoutId={String(id ?? '')} />;
}
