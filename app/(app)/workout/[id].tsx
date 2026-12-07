import { useLocalSearchParams } from 'expo-router';

import { WorkoutEditor } from '@/features/training/components/WorkoutEditor';

export default function WorkoutEditorPage() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;

  return <WorkoutEditor sessionId={id ?? 'new'} />;
}
