import { isDayKey, type DayKey } from './dates';

/** Ein Abhak-Eintrag. `xp` = genau die vergebenen XP (für sauberes Rückgängigmachen). */
export interface CheckEntry {
  xp: number;
  at: number;
}

export interface SaveData {
  version: 1;
  /** Tag, an dem das Spiel zum ersten Mal gestartet wurde. */
  createdDay: DayKey;
  xp: number;
  /** Tag → Habit-ID → Eintrag */
  log: Record<DayKey, Record<string, CheckEntry>>;
  /** Längste je erreichte Serie pro Gewohnheit (das "Denkmal") – geht nie verloren. */
  best: Record<string, number>;
  /** Enthaltsamkeits-Gewohnheiten: Beginn der aktuellen Serie. */
  since: Record<string, DayKey>;
  /** Belohnungen, deren Freischaltung schon angezeigt wurde. */
  rewardsSeen: string[];
}

export function createEmptySave(today: DayKey): SaveData {
  return { version: 1, createdDay: today, xp: 0, log: {}, best: {}, since: {}, rewardsSeen: [] };
}

/** Prüft und repariert geladene Daten defensiv (kaputte Einträge werden verworfen, nicht der ganze Spielstand). */
export function sanitizeSave(raw: unknown, today: DayKey): SaveData {
  const base = createEmptySave(today);
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<SaveData>;
  if (r.version !== 1) return base; // hier später Migrationen einhängen
  const out: SaveData = {
    version: 1,
    createdDay: isDayKey(r.createdDay) ? r.createdDay : today,
    xp: Number.isFinite(r.xp) && (r.xp as number) >= 0 ? (r.xp as number) : 0,
    log: {},
    best: {},
    since: {},
    rewardsSeen: Array.isArray(r.rewardsSeen) ? r.rewardsSeen.filter((x) => typeof x === 'string') : [],
  };
  for (const [day, entries] of Object.entries(r.log ?? {})) {
    if (!isDayKey(day) || !entries || typeof entries !== 'object') continue;
    const clean: Record<string, CheckEntry> = {};
    for (const [id, e] of Object.entries(entries)) {
      if (e && Number.isFinite(e.xp)) clean[id] = { xp: e.xp, at: Number(e.at) || 0 };
    }
    if (Object.keys(clean).length) out.log[day] = clean;
  }
  for (const [id, v] of Object.entries(r.best ?? {})) if (Number.isFinite(v)) out.best[id] = v;
  for (const [id, v] of Object.entries(r.since ?? {})) if (isDayKey(v)) out.since[id] = v;
  return out;
}
