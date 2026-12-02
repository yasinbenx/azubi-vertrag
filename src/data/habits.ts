/**
 * Konfiguration der Gewohnheiten. Neue Gewohnheit = neuer Eintrag hier
 * + ein Interaktionspunkt an einem Ort (scene/locations).
 */
export type LocationId = 'mosque' | 'library' | 'gym' | 'oasis';
export type HabitKind = 'prayer' | 'daily' | 'abstinence';

export interface HabitDef {
  id: string;
  /** Kurzer Name (HUD, Tagesübersicht). */
  name: string;
  /** Text am Interaktionspunkt. */
  actionLabel: string;
  location: LocationId;
  kind: HabitKind;
}

export const HABITS: HabitDef[] = [
  { id: 'fajr', name: 'Fajr', actionLabel: 'Fajr', location: 'mosque', kind: 'prayer' },
  { id: 'dhuhr', name: 'Dhuhr', actionLabel: 'Dhuhr', location: 'mosque', kind: 'prayer' },
  { id: 'asr', name: 'Asr', actionLabel: 'Asr', location: 'mosque', kind: 'prayer' },
  { id: 'maghrib', name: 'Maghrib', actionLabel: 'Maghrib', location: 'mosque', kind: 'prayer' },
  { id: 'isha', name: 'Isha', actionLabel: 'Isha', location: 'mosque', kind: 'prayer' },
  { id: 'quran', name: 'Quran', actionLabel: 'Quran lesen', location: 'library', kind: 'daily' },
  { id: 'gym', name: 'Training', actionLabel: 'Training', location: 'gym', kind: 'daily' },
  // Bewusst neutral benannt.
  { id: 'oasis', name: 'Oase', actionLabel: 'Oase pflegen', location: 'oasis', kind: 'abstinence' },
];

export const PRAYERS = HABITS.filter((h) => h.kind === 'prayer');

export function habitById(id: string): HabitDef {
  const h = HABITS.find((x) => x.id === id);
  if (!h) throw new Error(`Unbekannte Gewohnheit: ${id}`);
  return h;
}
