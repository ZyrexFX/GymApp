import type { StoreItem } from '../store';

const RARITY_SUFFIX = /_(common|rare|epic)$/;

/** Stable part of a SKU, without its rarity suffix. */
export function storeSku(item: Pick<StoreItem, 'sku'>): string {
  return item.sku.replace(RARITY_SUFFIX, '');
}

/** Protein still missing for a purchase, rounded up to a whole unit. */
export function shortfall(price: number, balance: number): number {
  if (!Number.isFinite(price) || !Number.isFinite(balance)) return 0;
  return Math.max(0, Math.ceil(price - balance));
}

/** HH:MM:SS until the daily refresh. Negative or invalid values read as zero. */
export function formatCountdown(target: string | number, now: number = Date.now()): string {
  const deadline = typeof target === 'number' ? target : Date.parse(target);
  const remaining = deadline - now;
  if (!Number.isFinite(remaining) || remaining <= 0) return '00:00:00';

  const total = Math.floor(remaining / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return [hours, minutes, seconds].map((part) => String(part).padStart(2, '0')).join(':');
}

/** Split a list into fixed-size rows so the last row can keep equal card widths. */
export function splitRows<T>(items: readonly T[], columns: number): T[][] {
  if (columns < 1) return [items.slice()];
  const rows: T[][] = [];
  for (let index = 0; index < items.length; index += columns) {
    rows.push(items.slice(index, index + columns));
  }
  return rows;
}
