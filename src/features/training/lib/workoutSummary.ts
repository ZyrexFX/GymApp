import AsyncStorage from '@react-native-async-storage/async-storage';

import type { GameQuest, GameSummary } from '@/features/game/types';
import { rankLiftOrder, type RankLiftKey, type RankSnapshot } from '@/features/rank/types';
import type { RankTier } from '@/contracts';
import {
  isSetType,
  normalizeSetType,
  type WorkoutDraft,
  type WorkoutPresetExercise,
} from '../types';
import { MAX_SESSION_SECONDS } from './player';
import { summaryOfDraft } from './workoutDraft';

export type WorkoutOrigin = 'fresh' | 'routine';

export type WorkoutPersonalBest = {
  lift: RankLiftKey;
  tier: RankTier;
  e1rmKg: number;
  weightKg: number;
  reps: number;
};

export type WorkoutRankUp = {
  lift: RankLiftKey;
  fromTier: RankTier | null;
  toTier: RankTier;
};

export type WorkoutSessionSummary = {
  version: 1;
  workoutId: string;
  name: string;
  localDate: string;
  savedAt: string;
  exerciseCount: number;
  setCount: number;
  completedCount: number;
  volumeKg: number;
  expEarned: number;
  proteinEarned: number;
  proteinBefore: number;
  proteinAfter: number;
  totalExp: number;
  level: number;
  levelBefore: number | null;
  leveledUp: boolean;
  questsCompleted: number;
  questTotal: number;
  quests: GameQuest[];
  streak: number;
  personalBests: WorkoutPersonalBest[];
  /** Durasi sesi di player. Kosong untuk ringkasan lama. */
  durationSeconds?: number;
  /** Asal sesi: mulai kosong atau dari rutinitas. Kosong untuk ringkasan lama. */
  origin?: WorkoutOrigin;
  /** Kenaikan tier rank pada sesi ini, bila ada. */
  rankUp?: WorkoutRankUp | null;
  /** Salinan exercise untuk tombol simpan rutinitas setelah sesi baru. */
  routineExercises?: WorkoutPresetExercise[];
};

export type WorkoutSummaryInput = {
  draft: WorkoutDraft;
  beforeExp: GameSummary | null;
  afterExp: GameSummary | null;
  beforeRank: RankSnapshot | null;
  afterRank: RankSnapshot | null;
  savedAt: string;
  origin?: WorkoutOrigin;
};

const SUMMARY_PREFIX = 'gymapp.workout.summary.';

function summaryKey(id: string): string {
  return `${SUMMARY_PREFIX}${id}`;
}

function delta(after: number | null | undefined, before: number | null | undefined): number {
  if (typeof after !== 'number' || typeof before !== 'number') return 0;
  return Math.max(0, after - before);
}

function liftRecord(snapshot: RankSnapshot | null, lift: RankLiftKey) {
  return snapshot?.lifts.find((entry) => entry.lift === lift)?.all_time ?? null;
}

function collectPersonalBests(
  before: RankSnapshot | null,
  after: RankSnapshot | null,
): WorkoutPersonalBest[] {
  if (!after) return [];

  const bests: WorkoutPersonalBest[] = [];
  for (const lift of rankLiftOrder) {
    const next = liftRecord(after, lift);
    if (!next) continue;

    const previous = liftRecord(before, lift);
    if (previous && previous.record_id === next.record_id) continue;

    bests.push({
      lift,
      tier: next.tier,
      e1rmKg: next.e1rm_kg,
      weightKg: next.weight_kg,
      reps: next.reps,
    });
  }

  return bests;
}

const RANK_TIER_ORDER: RankTier[] = [
  'Unranked',
  'Iron',
  'Bronze',
  'Silver',
  'Gold',
  'Platinum',
  'Diamond',
  'Elite',
];

function tierRank(tier: RankTier): number {
  const index = RANK_TIER_ORDER.indexOf(tier);
  return index < 0 ? 0 : index;
}

function collectRankUp(
  before: RankSnapshot | null,
  after: RankSnapshot | null,
): WorkoutRankUp | null {
  if (!after) return null;

  for (const lift of rankLiftOrder) {
    const next = liftRecord(after, lift);
    if (!next || next.tier === 'Unranked') continue;

    const previous = liftRecord(before, lift);
    if (!previous) return { lift, fromTier: null, toTier: next.tier };
    if (tierRank(next.tier) > tierRank(previous.tier)) {
      return { lift, fromTier: previous.tier, toTier: next.tier };
    }
  }

  return null;
}

function routineExercisesFromDraft(draft: WorkoutDraft): WorkoutPresetExercise[] {
  return draft.exercises.map((block) => ({
    exercise: block.exercise,
    sets: block.sets.map((set) => ({
      weightKg: set.weightKg,
      reps: set.reps,
      setType: normalizeSetType(set.setType),
    })),
  }));
}

export function buildWorkoutSummary(input: WorkoutSummaryInput): WorkoutSessionSummary {
  const stats = summaryOfDraft(input.draft);
  const beforeExp = input.beforeExp;
  const afterExp = input.afterExp;
  const origin: WorkoutOrigin = input.origin ?? 'fresh';

  const levelBefore = beforeExp?.currentLevel ?? null;
  const level = afterExp?.currentLevel ?? levelBefore ?? 1;

  return {
    version: 1,
    workoutId: input.draft.id,
    name: input.draft.name,
    localDate: input.draft.localDate,
    savedAt: input.savedAt,
    exerciseCount: stats.exerciseCount,
    setCount: stats.setCount,
    completedCount: stats.completedCount,
    volumeKg: stats.volumeKg,
    expEarned: delta(afterExp?.totalExp, beforeExp?.totalExp),
    proteinEarned: delta(afterExp?.proteinBalance, beforeExp?.proteinBalance),
    proteinBefore: beforeExp?.proteinBalance ?? 0,
    proteinAfter: afterExp?.proteinBalance ?? beforeExp?.proteinBalance ?? 0,
    totalExp: afterExp?.totalExp ?? beforeExp?.totalExp ?? 0,
    level,
    levelBefore,
    leveledUp: levelBefore !== null && level > levelBefore,
    questsCompleted: delta(afterExp?.completedQuests, beforeExp?.completedQuests),
    questTotal: afterExp?.quests.length ?? beforeExp?.quests.length ?? 0,
    quests: afterExp?.quests ?? beforeExp?.quests ?? [],
    streak: afterExp?.currentStreak ?? beforeExp?.currentStreak ?? 0,
    personalBests: collectPersonalBests(input.beforeRank, input.afterRank),
    durationSeconds: sessionSeconds(input.draft, input.savedAt),
    origin,
    rankUp: collectRankUp(input.beforeRank, input.afterRank),
    routineExercises: origin === 'fresh' ? routineExercisesFromDraft(input.draft) : undefined,
  };
}

/** Detik dari mulai sesi sampai disimpan, dibatasi 12 jam. */
function sessionSeconds(draft: WorkoutDraft, savedAt: string): number {
  const started = draft.startedAt ? Date.parse(draft.startedAt) : Number.NaN;
  const saved = Date.parse(savedAt);
  if (!Number.isFinite(started) || !Number.isFinite(saved)) return 0;

  const elapsed = Math.floor((saved - started) / 1000);
  if (elapsed <= 0) return 0;
  return Math.min(elapsed, MAX_SESSION_SECONDS);
}

function isPersonalBest(value: unknown): value is WorkoutPersonalBest {
  if (typeof value !== 'object' || value === null) return false;
  const best = value as Partial<WorkoutPersonalBest>;
  return (
    typeof best.lift === 'string' &&
    (rankLiftOrder as readonly string[]).includes(best.lift) &&
    typeof best.tier === 'string' &&
    typeof best.e1rmKg === 'number' &&
    typeof best.weightKg === 'number' &&
    typeof best.reps === 'number'
  );
}

function isQuest(value: unknown): value is GameQuest {
  if (typeof value !== 'object' || value === null) return false;
  const quest = value as Partial<GameQuest>;
  return (
    typeof quest.category === 'string' &&
    typeof quest.key === 'string' &&
    typeof quest.completed === 'boolean'
  );
}

function isRankTierValue(value: unknown): value is RankTier {
  return typeof value === 'string' && (RANK_TIER_ORDER as readonly string[]).includes(value);
}

function isRankUp(value: unknown): value is WorkoutRankUp {
  if (typeof value !== 'object' || value === null) return false;
  const rankUp = value as Partial<WorkoutRankUp>;
  return (
    typeof rankUp.lift === 'string' &&
    (rankLiftOrder as readonly string[]).includes(rankUp.lift) &&
    (rankUp.fromTier === null || isRankTierValue(rankUp.fromTier)) &&
    isRankTierValue(rankUp.toTier)
  );
}

function isRoutineExercise(value: unknown): value is WorkoutPresetExercise {
  if (typeof value !== 'object' || value === null) return false;
  const block = value as Partial<WorkoutPresetExercise>;
  if (typeof block.exercise !== 'object' || block.exercise === null) return false;
  const exercise = block.exercise as Record<string, unknown>;
  if (
    typeof exercise.id !== 'string' ||
    typeof exercise.slug !== 'string' ||
    typeof exercise.nameEn !== 'string' ||
    typeof exercise.nameId !== 'string'
  ) {
    return false;
  }

  return (
    Array.isArray(block.sets) &&
    block.sets.every((set) => {
      if (typeof set !== 'object' || set === null) return false;
      const item = set as { weightKg?: unknown; reps?: unknown; setType?: unknown };
      return (
        typeof item.weightKg === 'string' &&
        typeof item.reps === 'string' &&
        (item.setType === undefined || isSetType(item.setType))
      );
    })
  );
}

export function isWorkoutSummary(value: unknown): value is WorkoutSessionSummary {
  if (typeof value !== 'object' || value === null) return false;
  const summary = value as Partial<WorkoutSessionSummary>;

  return (
    summary.version === 1 &&
    typeof summary.workoutId === 'string' &&
    typeof summary.name === 'string' &&
    typeof summary.localDate === 'string' &&
    typeof summary.savedAt === 'string' &&
    typeof summary.exerciseCount === 'number' &&
    typeof summary.setCount === 'number' &&
    typeof summary.completedCount === 'number' &&
    typeof summary.volumeKg === 'number' &&
    typeof summary.expEarned === 'number' &&
    typeof summary.proteinEarned === 'number' &&
    typeof summary.proteinBefore === 'number' &&
    typeof summary.proteinAfter === 'number' &&
    typeof summary.totalExp === 'number' &&
    typeof summary.level === 'number' &&
    (summary.levelBefore === null || typeof summary.levelBefore === 'number') &&
    typeof summary.leveledUp === 'boolean' &&
    typeof summary.questsCompleted === 'number' &&
    typeof summary.questTotal === 'number' &&
    Array.isArray(summary.quests) &&
    summary.quests.every(isQuest) &&
    typeof summary.streak === 'number' &&
    (summary.durationSeconds === undefined || typeof summary.durationSeconds === 'number') &&
    (summary.origin === undefined || summary.origin === 'fresh' || summary.origin === 'routine') &&
    (summary.rankUp === undefined || summary.rankUp === null || isRankUp(summary.rankUp)) &&
    (summary.routineExercises === undefined ||
      (Array.isArray(summary.routineExercises) &&
        summary.routineExercises.every(isRoutineExercise))) &&
    Array.isArray(summary.personalBests) &&
    summary.personalBests.every(isPersonalBest)
  );
}

export async function writeWorkoutSummary(summary: WorkoutSessionSummary): Promise<void> {
  await AsyncStorage.setItem(summaryKey(summary.workoutId), JSON.stringify(summary));
}

export async function readWorkoutSummary(id: string): Promise<WorkoutSessionSummary | null> {
  const raw = await AsyncStorage.getItem(summaryKey(id));
  if (!raw) return null;

  try {
    const parsed: unknown = JSON.parse(raw);
    return isWorkoutSummary(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function removeWorkoutSummary(id: string): Promise<void> {
  await AsyncStorage.removeItem(summaryKey(id));
}
