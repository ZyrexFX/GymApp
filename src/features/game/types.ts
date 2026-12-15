export type GameQuestCategory = 'activity' | 'nutrition' | 'light';

export type GameQuestKey =
  | 'activity_sets'
  | 'activity_cardio'
  | 'nutrition_meals'
  | 'light_weigh_in'
  | 'light_cardio';

export type GameQuest = {
  category: GameQuestCategory;
  key: GameQuestKey;
  completed: boolean;
};

/** Bentuk JSON dari `get_my_exp()` milik Dev B. */
export type GameSummary = {
  totalExp: number;
  currentLevel: number;
  highestLevel: number;
  skillPointsEarned: number;
  proteinBalance: number;
  localDate: string;
  questExp: number;
  streakExp: number;
  currentStreak: number;
  quests: GameQuest[];
  completedQuests: number;
};

export const GAME_QUEST_EXP = 40;
export const GAME_QUEST_PROTEIN = 10;
