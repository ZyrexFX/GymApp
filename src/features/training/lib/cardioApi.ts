import { supabase } from '@/shared/supabase/client';
import type { CardioLogRow } from '@/shared/supabase/database.types';
import type { CardioInput, SavedCardio } from '../types';
import { parseCardioType } from './cardio';

function toError(error: unknown): Error {
  if (error instanceof Error) return error;
  if (typeof error === 'string') return new Error(error);
  return new Error('network_error');
}

function mapCardio(row: CardioLogRow): SavedCardio | null {
  const type = parseCardioType(row.type);
  if (!type) return null;

  return {
    id: row.id,
    type,
    minutes: Number(row.minutes),
    distanceKm: row.distance_km === null ? null : Number(row.distance_km),
    localDate: row.local_date,
    performedAt: row.performed_at,
    recordedAt: row.recorded_at,
    updatedAt: row.updated_at,
  };
}

export async function listCardio(
  limit = 20,
): Promise<{ logs: SavedCardio[]; error: Error | null }> {
  if (!supabase) return { logs: [], error: new Error('not_configured') };

  try {
    const { data, error } = await supabase
      .from('cardio_logs')
      .select('*')
      .order('performed_at', { ascending: false })
      .limit(limit);

    if (error) return { logs: [], error: new Error(error.message) };

    const logs: SavedCardio[] = [];
    for (const row of (data ?? []) as CardioLogRow[]) {
      const mapped = mapCardio(row);
      if (mapped) logs.push(mapped);
    }

    return { logs, error: null };
  } catch (error) {
    return { logs: [], error: toError(error) };
  }
}

export async function saveCardio(
  input: CardioInput & { id?: string },
): Promise<{ id: string | null; error: Error | null }> {
  if (!supabase) return { id: null, error: new Error('not_configured') };

  try {
    const { data, error } = await supabase.rpc('save_cardio_log', {
      p_log_id: (input.id ?? null) as unknown as string,
      p_type: input.type,
      p_minutes: input.minutes,
      // Kolom boleh null; tipe RPC hasil generate tidak menandai argumen nullable.
      p_distance_km: input.distanceKm as unknown as number,
      p_local_date: input.localDate,
      p_performed_at: input.performedAt,
      p_recorded_at: input.recordedAt,
    });

    return { id: data ?? null, error: error ? new Error(error.message) : null };
  } catch (error) {
    return { id: null, error: toError(error) };
  }
}

export async function deleteCardio(
  id: string,
  timing: { localDate: string; recordedAt: string },
): Promise<{ error: Error | null }> {
  if (!supabase) return { error: new Error('not_configured') };

  try {
    const { error } = await supabase.rpc('delete_cardio_log', {
      p_log_id: id,
      p_local_date: timing.localDate,
      p_recorded_at: timing.recordedAt,
    });

    return { error: error ? new Error(error.message) : null };
  } catch (error) {
    return { error: toError(error) };
  }
}

export function isCardioNotFound(error: Error | null): boolean {
  return Boolean(error && error.message.includes('cardio_not_found'));
}
