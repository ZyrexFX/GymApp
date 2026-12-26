export const DAILY_WORKOUT_EXP_CAP = 150;
export const DAILY_CARDIO_EXP_CAP = 90;
export const DAILY_FOOD_EXP = 30;
export const DAILY_QUEST_EXP_CAP = 120;
export const DAILY_STREAK_EXP = 30;
export const DAILY_BASE_EXP_CAP = 270;
export const DAILY_TOTAL_EXP_CAP = 420;

/** Batas set yang dihitung server untuk EXP latihan. */
export const DAILY_SET_CAP = 20;
export const DAILY_SET_EXP = 5;
export const WORKOUT_BONUS_SETS = 6;
export const WORKOUT_BONUS_EXP = 50;
export const WORKOUT_PROTEIN_REWARD = 15;
export const LEVEL_UP_PROTEIN = 50;
export const ACTIVE_CARDIO_MINUTES = 20;

export type DailyExpInput = {
  sessionSetCounts: number[];
  cardioMinutes: number[];
  foodEntryCount: number;
  foodMealSlots: number;
  completedQuests: number;
};

export type DailyExpBreakdown = {
  sets: number;
  cardioMinutes: number;
  foodComplete: boolean;
  workoutExp: number;
  cardioExp: number;
  foodExp: number;
  questExp: number;
  streakExp: number;
  baseExp: number;
  totalExp: number;
  activeDay: boolean;
  baseCap: number;
  totalCap: number;
};

/**
 * Perkiraan EXP hari ini dari data yang bisa dibaca klien. Server tetap
 * otoritatif; angka ini hanya untuk progres di Beranda.
 */
export function estimateDailyExp(input: DailyExpInput): DailyExpBreakdown {
  const sessionSetCounts = input.sessionSetCounts
    .map((count) => (Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0))
    .filter((count) => count > 0);
  const sets = sessionSetCounts.reduce((total, count) => total + count, 0);
  const hasBonusSession = sets >= WORKOUT_BONUS_SETS;

  const cardioMinutes = input.cardioMinutes
    .map((minutes) => (Number.isFinite(minutes) ? Math.max(0, Math.floor(minutes)) : 0))
    .reduce((total, minutes) => total + minutes, 0);

  const foodComplete = input.foodEntryCount >= 3 && input.foodMealSlots >= 2;
  const completedQuests = Math.max(0, Math.min(3, Math.floor(input.completedQuests)));

  const workoutExp = Math.min(DAILY_SET_CAP, sets) * 5 + (hasBonusSession ? WORKOUT_BONUS_EXP : 0);
  const cardioExp = Math.min(30, cardioMinutes) * 3;
  const foodExp = foodComplete ? DAILY_FOOD_EXP : 0;
  const activeDay = hasBonusSession || foodComplete || cardioMinutes >= ACTIVE_CARDIO_MINUTES;
  const questExp = completedQuests * 40;
  const streakExp = activeDay ? DAILY_STREAK_EXP : 0;
  const baseExp = Math.min(DAILY_BASE_EXP_CAP, workoutExp + cardioExp + foodExp);
  const totalExp = Math.min(
    DAILY_TOTAL_EXP_CAP,
    baseExp + Math.min(DAILY_QUEST_EXP_CAP, questExp) + streakExp,
  );

  return {
    sets,
    cardioMinutes,
    foodComplete,
    workoutExp,
    cardioExp,
    foodExp,
    questExp,
    streakExp,
    baseExp,
    totalExp,
    activeDay,
    baseCap: DAILY_BASE_EXP_CAP,
    totalCap: DAILY_TOTAL_EXP_CAP,
  };
}
