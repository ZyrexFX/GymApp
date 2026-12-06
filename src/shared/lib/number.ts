/** Menerima "62,5" dan "62.5" seperti diminta PRD. */
export function parseDecimalInput(input: string): number | null {
  const normalized = input.trim().replace(',', '.');
  if (!/^\d+([.]\d{1,2})?$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

export function parseWeightKg(input: string): number | null {
  const value = parseDecimalInput(input);
  if (value === null || value < 20 || value > 500) return null;
  return value;
}

export function parseHeightCm(input: string): number | null {
  const value = parseDecimalInput(input);
  if (value === null || value < 50 || value > 250) return null;
  return value;
}

export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}
