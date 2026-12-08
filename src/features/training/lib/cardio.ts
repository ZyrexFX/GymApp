import { parseDecimalInput } from '@/shared/lib/number';
import type { CardioType } from '../types';

export const CARDIO_MIN_MINUTES = 1;
export const CARDIO_MAX_MINUTES = 1440;
export const CARDIO_MAX_DISTANCE_KM = 1000;

const CARDIO_TYPE_SET: ReadonlySet<string> = new Set<CardioType>([
  'walk',
  'run',
  'cycle',
  'swim',
  'row',
  'other',
]);

export function parseCardioType(value: unknown): CardioType | null {
  return typeof value === 'string' && CARDIO_TYPE_SET.has(value) ? (value as CardioType) : null;
}

/** Durasi disimpan sebagai menit bulat antara 1 dan 1440 (24 jam). */
export function parseCardioMinutes(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d{1,4}$/.test(trimmed)) return null;

  const minutes = Number(trimmed);
  if (minutes < CARDIO_MIN_MINUTES || minutes > CARDIO_MAX_MINUTES) return null;
  return minutes;
}

/** Jarak opsional; string kosong berarti jarak tidak dicatat. */
export function parseCardioDistance(value: string): { ok: boolean; value: number | null } {
  const trimmed = value.trim();
  if (trimmed.length === 0) return { ok: true, value: null };

  const parsed = parseDecimalInput(trimmed);
  if (parsed === null || parsed > CARDIO_MAX_DISTANCE_KM) return { ok: false, value: null };
  return { ok: true, value: parsed };
}

export type CardioValidationError = 'invalid_minutes' | 'invalid_distance';

export type CardioFormValues = {
  minutes: number;
  distanceKm: number | null;
};

export type CardioValidationResult =
  { values: CardioFormValues; error: null } | { values: null; error: CardioValidationError };

export function validateCardioForm(form: {
  minutes: string;
  distance: string;
}): CardioValidationResult {
  const minutes = parseCardioMinutes(form.minutes);
  if (minutes === null) return { values: null, error: 'invalid_minutes' };

  const distance = parseCardioDistance(form.distance);
  if (!distance.ok) return { values: null, error: 'invalid_distance' };

  return { values: { minutes, distanceKm: distance.value }, error: null };
}
