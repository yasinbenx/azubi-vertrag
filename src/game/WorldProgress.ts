import { HABITS, PRAYERS } from '../data/habits';
import type { HabitTracker } from './HabitTracker';

/**
 * Übersetzt den Fortschritt in sichtbare Weltparameter (alle Werte 0..1).
 * Reine Funktion → leicht testbar und an einer Stelle justierbar.
 *
 * Grundsatz: Fortschritt wächst schnell am Anfang und flacht ab (1 − e^(−x/k)).
 * Verpasste Tage dimmen/welken, aber ein Rest aus dem Rekord bleibt immer erhalten.
 */
export interface WorldVisuals {
  prayers: Array<{ lit: boolean; dust: number }>;
  allPrayers: boolean;
  towerGlow: number;
  bloom: number;
  wilt: number;
  strength: number;
  /** Rekorde für das Denkmal. */
  records: Record<'prayers' | 'quran' | 'gym' | 'oasis', number>;
}

export const grow = (x: number, k: number) => 1 - Math.exp(-Math.max(0, x) / k);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function computeVisuals(t: HabitTracker): WorldVisuals {
  const prayers = PRAYERS.map((p) => {
    const s = t.streak(p.id);
    return { lit: s.doneToday, dust: clamp01(s.daysMissed / 5) };
  });

  // Lichtturm: Quran-Serie
  const q = t.streak('quran');
  const towerBase = grow(q.current, 10) * Math.max(0.25, 1 - 0.2 * q.daysMissed);
  const towerGlow = clamp01(Math.max(0.12 + 0.2 * grow(q.best, 10), towerBase) + (q.doneToday ? 0.1 : 0));

  // Oase: Tage seit Neubeginn; Welken, wenn lange nicht gepflegt
  const o = t.streak('oasis');
  const bloom = clamp01(Math.max(grow(o.current, 14), 0.3 * grow(o.best, 14)));
  const since = t.daysSinceDone('oasis');
  const wilt = since === null ? 0 : clamp01((since - 1) / 6) * 0.7;

  // Training: Gesamtzahl macht kräftiger, Pausen nehmen nur etwas weg
  const g = t.streak('gym');
  const strength = clamp01(grow(g.total, 25) * (1 - Math.min(0.25, g.daysMissed * 0.03)));

  const best = (id: string) => (HABITS.some((h) => h.id === id) ? t.streak(id).best : 0);
  const set = t.prayerSetStreak();
  return {
    prayers,
    allPrayers: set.doneToday,
    towerGlow,
    bloom,
    wilt,
    strength,
    records: { prayers: set.best, quran: best('quran'), gym: best('gym'), oasis: best('oasis') },
  };
}
