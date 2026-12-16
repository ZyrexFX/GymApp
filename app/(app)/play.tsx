import { useLocalSearchParams } from 'expo-router';

import { ExercisePlayerScreen } from '@/features/training/components/ExercisePlayerScreen';

export default function PlayPage() {
  const { presetId, draftId } = useLocalSearchParams<{
    presetId?: string;
    draftId?: string;
  }>();

  return (
    <ExercisePlayerScreen
      presetId={presetId ? String(presetId) : null}
      draftId={draftId ? String(draftId) : null}
    />
  );
}
