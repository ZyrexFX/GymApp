import { rankTierRank } from '@/features/rank/lib/rankDivisions';
import type { TranslationParams } from '@/shared/i18n/types';

import type { WorkoutRankUp, WorkoutTripleGold } from './workoutSummary';

type Translate = (key: string, params?: TranslationParams) => string;

/**
 * Contextual line shown under the division rank-up shield. Gold crossings
 * mention Triple Gold progress, while other promotions get a short nudge.
 */
export function rankUpMessage({
  t,
  rankUp,
  tripleGold,
  liftName,
  shortLiftName,
  toRankLabel,
}: {
  t: Translate;
  rankUp: WorkoutRankUp;
  tripleGold?: WorkoutTripleGold | null;
  liftName: string;
  shortLiftName: string;
  toRankLabel: string;
}): string {
  const newlyGold =
    rankTierRank(rankUp.toTier) >= rankTierRank('Gold') &&
    (rankUp.fromTier === null || rankTierRank(rankUp.fromTier) < rankTierRank('Gold'));

  if (tripleGold && newlyGold) {
    const remainingNames = tripleGold.remaining.map((entry) =>
      t(`training.rankUp.shortLift.${entry.lift}`),
    );
    const remainingLabel =
      remainingNames.length <= 1
        ? remainingNames[0]
        : remainingNames.length === 2
          ? t('training.rankUp.listTwo', {
              first: remainingNames[0],
              second: remainingNames[1],
            })
          : remainingNames.join(', ');

    if (tripleGold.count >= tripleGold.total) {
      return t('training.rankUp.messageTripleGold', { lift: shortLiftName });
    }
    if (tripleGold.count === 2 && remainingLabel) {
      return t('training.rankUp.messageSecondGold', {
        lift: shortLiftName,
        remaining: remainingLabel,
      });
    }
    if (tripleGold.count === 1 && remainingLabel) {
      return t('training.rankUp.messageFirstGold', {
        lift: shortLiftName,
        remaining: remainingLabel,
      });
    }
  }

  if (tripleGold && rankTierRank(rankUp.toTier) >= rankTierRank('Gold')) {
    return t('training.rankUp.messageGoldProgress', {
      lift: shortLiftName,
      rank: toRankLabel,
      count: tripleGold.count,
      total: tripleGold.total,
    });
  }

  return t('training.rankUp.messageGeneric', {
    lift: liftName,
    rank: toRankLabel,
  });
}
