/**
 * Kalendertage in lokaler Zeit als "YYYY-MM-DD".
 * Differenzen werden über UTC-Tagesnummern gerechnet, damit Sommer-/Winterzeit nichts verschiebt.
 */
export type DayKey = string;

const pad = (n: number) => String(n).padStart(2, '0');

export function dayKey(d: Date): DayKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function dayNumber(k: DayKey): number {
  const [y, m, d] = k.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}

export function addDays(k: DayKey, n: number): DayKey {
  const t = new Date((dayNumber(k) + n) * 86_400_000);
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** Wie viele Tage liegt `b` nach `a`? */
export function diffDays(a: DayKey, b: DayKey): number {
  return dayNumber(b) - dayNumber(a);
}

export function isDayKey(v: unknown): v is DayKey {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
}
