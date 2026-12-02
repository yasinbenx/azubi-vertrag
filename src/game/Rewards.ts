import type { WorldVisuals } from './WorldProgress';

export type RewardTrack = keyof WorldVisuals['records'];
export type RewardKind = 'tier' | 'kleidung' | 'deko';

export interface RewardDef {
  id: string;
  track: RewardTrack;
  /** Benötigter Rekord in Tagen (Meilenstein). */
  days: 7 | 30 | 100;
  name: string;
  icon: string;
  kind: RewardKind;
  description: string;
}

/** Alle Belohnungen. Freigeschaltet über den Rekord (geht nie verloren) – einmal erreicht, für immer da. */
export const REWARDS: RewardDef[] = [
  { id: 'cat', track: 'prayers', days: 7, name: 'Katze', icon: '🐈', kind: 'tier', description: 'Eine kleine Katze streift über den Platz.' },
  { id: 'lanterns', track: 'prayers', days: 30, name: 'Laternenkette', icon: '🏮', kind: 'deko', description: 'Lichterketten zwischen den Palmen.' },
  { id: 'golddome', track: 'prayers', days: 100, name: 'Goldene Kuppel', icon: '🕌', kind: 'deko', description: 'Die Moscheekuppel erstrahlt in Gold.' },
  { id: 'birds', track: 'quran', days: 7, name: 'Vögel', icon: '🐦', kind: 'tier', description: 'Vögel kreisen um den Lichtturm.' },
  { id: 'vest', track: 'quran', days: 30, name: 'Goldene Weste', icon: '🦺', kind: 'kleidung', description: 'Eine bestickte Weste für deinen Jungen.' },
  { id: 'carpet', track: 'quran', days: 100, name: 'Leseteppich', icon: '🧶', kind: 'deko', description: 'Ein gemusterter Teppich vor der Bibliothek.' },
  { id: 'headband', track: 'gym', days: 7, name: 'Stirnband', icon: '🎽', kind: 'kleidung', description: 'Ein Stirnband für das Training.' },
  { id: 'cape', track: 'gym', days: 30, name: 'Umhang', icon: '🧣', kind: 'kleidung', description: 'Ein wehender Umhang.' },
  { id: 'trophy', track: 'gym', days: 100, name: 'Goldene Trophäe', icon: '🏆', kind: 'deko', description: 'Eine Trophäe auf dem Trainingsplatz.' },
  { id: 'butterflies', track: 'oasis', days: 7, name: 'Schmetterlinge', icon: '🦋', kind: 'tier', description: 'Schmetterlinge tanzen über den Blumen.' },
  { id: 'ducks', track: 'oasis', days: 30, name: 'Enten', icon: '🦆', kind: 'tier', description: 'Enten schwimmen im Teich.' },
  { id: 'pomegranate', track: 'oasis', days: 100, name: 'Granatapfelbaum', icon: '🌳', kind: 'deko', description: 'Ein Granatapfelbaum in der Oase.' },
];

export function unlockedRewards(records: WorldVisuals['records']): Set<string> {
  return new Set(REWARDS.filter((r) => (records[r.track] ?? 0) >= r.days).map((r) => r.id));
}

/** Nächste noch gesperrte Belohnung je Bereich (für die Fortschrittsanzeige). */
export function nextRewards(records: WorldVisuals['records']): Array<{ reward: RewardDef; current: number }> {
  const out: Array<{ reward: RewardDef; current: number }> = [];
  for (const track of ['prayers', 'quran', 'gym', 'oasis'] as const) {
    const next = REWARDS.filter((r) => r.track === track && records[track] < r.days).sort((a, b) => a.days - b.days)[0];
    if (next) out.push({ reward: next, current: records[track] });
  }
  return out;
}
