import AsyncStorage from '@react-native-async-storage/async-storage';

import type { WorkoutDraft } from '../types';
import { isWorkoutDraft } from './workoutDraft';

const DRAFT_PREFIX = 'gymapp.workout.draft.';

function draftKey(id: string): string {
  return `${DRAFT_PREFIX}${id}`;
}

function parseDraft(raw: string | null): WorkoutDraft | null {
  if (!raw) return null;

  try {
    const parsed: unknown = JSON.parse(raw);
    return isWorkoutDraft(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function listWorkoutDrafts(): Promise<WorkoutDraft[]> {
  const keys = await AsyncStorage.getAllKeys();
  const draftKeys = keys.filter((key) => key.startsWith(DRAFT_PREFIX));
  if (draftKeys.length === 0) return [];

  const entries = await AsyncStorage.multiGet(draftKeys);
  const drafts: WorkoutDraft[] = [];

  for (const [, raw] of entries) {
    const draft = parseDraft(raw);
    if (draft) drafts.push(draft);
  }

  return drafts.sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
}

export async function readWorkoutDraft(id: string): Promise<WorkoutDraft | null> {
  const raw = await AsyncStorage.getItem(draftKey(id));
  return parseDraft(raw);
}

export async function writeWorkoutDraft(draft: WorkoutDraft): Promise<void> {
  await AsyncStorage.setItem(draftKey(draft.id), JSON.stringify(draft));
}

export async function removeWorkoutDraft(id: string): Promise<void> {
  await AsyncStorage.removeItem(draftKey(id));
}
