import type { GameQuest, GameQuestCategory, GameQuestKey, GameSummary } from '../types';

const QUEST_CATEGORIES: GameQuestCategory[] = ['activity', 'nutrition', 'light'];

const QUEST_KEYS: GameQuestKey[] = [
  'activity_sets',
  'activity_cardio',
  'nutrition_meals',
  'light_weigh_in',
  'light_cardio',
];

function asObject(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function normalizeQuest(value: unknown): GameQuest | null {
  const source = asObject(value);
  if (!source) return null;

  const category = source.category;
  const key = source.key;
  if (
    typeof category !== 'string' ||
    !(QUEST_CATEGORIES as readonly string[]).includes(category) ||
    typeof key !== 'string' ||
    !(QUEST_KEYS as readonly string[]).includes(key)
  ) {
    return null;
  }

  return {
    category: category as GameQuestCategory,
    key: key as GameQuestKey,
    completed: source.completed === true,
  };
}

export function normalizeGameSummary(value: unknown): GameSummary | null {
  const source = asObject(value);
  if (!source) return null;

  const quests = Array.isArray(source.quests)
    ? source.quests
        .map(normalizeQuest)
        .filter((quest): quest is GameQuest => quest !== null)
    : [];

  return {
    totalExp: Math.max(0, asNumber(source.total_exp)),
    currentLevel: Math.max(1, asNumber(source.current_level, 1)),
    highestLevel: Math.max(1, asNumber(source.highest_level, 1)),
    skillPointsEarned: Math.max(0, asNumber(source.skill_points_earned)),
    proteinBalance: Math.max(0, asNumber(source.protein_balance)),
    localDate: asString(source.local_date),
    questExp: Math.max(0, asNumber(source.quest_exp)),
    streakExp: Math.max(0, asNumber(source.streak_exp)),
    currentStreak: Math.max(0, asNumber(source.current_streak)),
    quests,
    completedQuests:
      typeof source.completed_quests === 'number'
        ? Math.max(0, source.completed_quests)
        : quests.filter((quest) => quest.completed).length,
  };
}

/**
 * Ambang EXP untuk mencapai level tertentu. Kebalikan dari
 * `level_for_exp` milik Dev B: level = floor((1 + sqrt(1 + exp * 0.08)) / 2).
 */
export function expForLevel(level: number): number {
  if (!Number.isFinite(level) || level <= 1) return 0;
  const target = Math.ceil(level);
  return Math.round((((2 * target - 1) ** 2 - 1) * 100) / 8);
}

export type LevelProgress = {
  level: number;
  startExp: number;
  endExp: number;
  currentExp: number;
  spanExp: number;
  ratio: number;
  remainingExp: number;
};

export function levelProgress(totalExp: number, level: number): LevelProgress {
  const safeLevel = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  const safeTotal = Math.max(0, Number.isFinite(totalExp) ? totalExp : 0);
  const startExp = expForLevel(safeLevel);
  const endExp = expForLevel(safeLevel + 1);
  const spanExp = Math.max(1, endExp - startExp);
  const currentExp = Math.max(0, Math.min(spanExp, safeTotal - startExp));

  return {
    level: safeLevel,
    startExp,
    endExp,
    currentExp,
    spanExp,
    ratio: Math.max(0, Math.min(1, currentExp / spanExp)),
    remainingExp: Math.max(0, endExp - safeTotal),
  };
}
