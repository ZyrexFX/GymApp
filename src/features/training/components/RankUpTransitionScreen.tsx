import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { LoadingScreen } from '@/shared/ui/LoadingScreen';
import {
  readWorkoutSummary,
  summaryRankUps,
  type WorkoutRankUp,
  type WorkoutSessionSummary,
} from '../lib/workoutSummary';
import { RankUpScreen } from './RankUpScreen';

/**
 * Pre-summary route: plays every rank-up transition once right after a workout
 * is saved, in lift order, then hands off to the session summary. Direct visits
 * without a stored promotion skip straight to the summary.
 */
export function RankUpTransitionScreen({ workoutId }: { workoutId: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [summary, setSummary] = useState<WorkoutSessionSummary | null>(null);
  const [rankUps, setRankUps] = useState<WorkoutRankUp[]>([]);
  const [index, setIndex] = useState(0);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;

    void (async () => {
      let stored: WorkoutSessionSummary | null = null;
      try {
        stored = await readWorkoutSummary(workoutId);
      } catch {
        stored = null;
      }

      if (!active) return;

      const promotions = stored ? summaryRankUps(stored) : [];
      if (!stored || promotions.length === 0) {
        router.replace(`/workout-summary/${workoutId}`);
        return;
      }

      setSummary(stored);
      setRankUps(promotions);
      setIndex(0);
      setChecking(false);
    })();

    return () => {
      active = false;
    };
  }, [router, workoutId]);

  if (checking || !summary || index >= rankUps.length) {
    return <LoadingScreen message={t('training.summary.loading')} />;
  }

  const rankUp = rankUps[index];

  function advance() {
    if (index + 1 < rankUps.length) {
      setIndex(index + 1);
      return;
    }
    router.replace(`/workout-summary/${workoutId}`);
  }

  return (
    <RankUpScreen
      key={`${index}-${rankUp.lift}-${rankUp.toTier}-${rankUp.toDivision ?? ''}`}
      visible
      rankUp={rankUp}
      tripleGold={summary.tripleGold}
      // Completing the celebration continues to the next promotion (or the
      // session summary when this was the last one).
      onDone={advance}
    />
  );
}
