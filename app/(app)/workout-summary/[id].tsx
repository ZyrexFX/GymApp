import { useLocalSearchParams } from 'expo-router';

import { WorkoutSummaryScreen } from '@/features/training/components/WorkoutSummaryScreen';

export default function WorkoutSummaryPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <WorkoutSummaryScreen workoutId={String(id ?? '')} />;
}
