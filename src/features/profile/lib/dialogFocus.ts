export const focusableSelector = [
  'a[href]',
  'button',
  'input',
  'select',
  'textarea',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/**
 * Indeks fokus berikutnya di dalam daftar yang berputar.
 * Indeks negatif berarti fokus saat ini berada di luar daftar.
 */
export function nextFocusIndex(current: number, length: number, shift: boolean): number {
  if (length <= 0) return -1;
  if (current < 0) return shift ? length - 1 : 0;
  return shift ? (current - 1 + length) % length : (current + 1) % length;
}
