import { guessCity } from './cities';

export type CalcMethod =
  | 'MuslimWorldLeague' | 'Turkey' | 'Egyptian' | 'Karachi' | 'UmmAlQura'
  | 'Dubai' | 'MoonsightingCommittee' | 'NorthAmerica' | 'Kuwait' | 'Qatar' | 'Singapore' | 'Tehran';

export const CALC_METHODS: Array<{ id: CalcMethod; label: string }> = [
  { id: 'MuslimWorldLeague', label: 'Muslim World League' },
  { id: 'Turkey', label: 'Diyanet (Türkei)' },
  { id: 'Egyptian', label: 'Ägypten' },
  { id: 'Karachi', label: 'Karachi' },
  { id: 'UmmAlQura', label: 'Umm al-Qura (Mekka)' },
  { id: 'Dubai', label: 'Dubai' },
  { id: 'MoonsightingCommittee', label: 'Moonsighting Committee' },
  { id: 'NorthAmerica', label: 'ISNA (Nordamerika)' },
  { id: 'Kuwait', label: 'Kuwait' },
  { id: 'Qatar', label: 'Katar' },
  { id: 'Singapore', label: 'Singapur' },
  { id: 'Tehran', label: 'Teheran' },
];

export interface LocationSetting {
  name: string;
  lat: number;
  lng: number;
  /** 'gps' = per Geolocation, 'city' = aus der Liste, 'guess' = automatisch vorgeschlagen (noch nicht bestätigt) */
  source: 'gps' | 'city' | 'guess';
}

export interface Settings {
  version: 1;
  location: LocationSetting;
  method: CalcMethod;
  /** Asr nach hanafitischer Rechtsschule (späterer Asr). */
  hanafi: boolean;
  /** Gebete erst ab Beginn ihrer Zeit abhakbar. */
  prayerTimeGate: boolean;
  music: boolean;
  /** Umgebungsgeräusche und Effekte. */
  sound: boolean;
  /** SHA-256 der PIN (mit Salz) oder null = keine Sperre. */
  pinHash: string | null;
  /** Begrüßung (Standortfrage) schon gezeigt. */
  onboarded: boolean;
}

export function defaultSettings(): Settings {
  const c = guessCity();
  return {
    version: 1,
    location: { name: c.name, lat: c.lat, lng: c.lng, source: 'guess' },
    method: c.tz === 'Europe/Istanbul' ? 'Turkey' : 'MuslimWorldLeague',
    hanafi: false,
    prayerTimeGate: true,
    music: true,
    sound: true,
    pinHash: null,
    onboarded: false,
  };
}

const KEY = 'habit-dorf:settings';

export function loadSettings(): Settings {
  const def = defaultSettings();
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!raw || raw.version !== 1) return def;
    const loc = raw.location;
    const validLoc = loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng) && typeof loc.name === 'string';
    return {
      version: 1,
      location: validLoc ? { name: loc.name, lat: loc.lat, lng: loc.lng, source: loc.source ?? 'city' } : def.location,
      method: CALC_METHODS.some((m) => m.id === raw.method) ? raw.method : def.method,
      hanafi: !!raw.hanafi,
      prayerTimeGate: raw.prayerTimeGate !== false,
      music: raw.music !== false,
      sound: raw.sound !== false,
      pinHash: typeof raw.pinHash === 'string' ? raw.pinHash : null,
      onboarded: !!raw.onboarded,
    };
  } catch {
    return def;
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* privater Modus: Einstellungen gelten nur für diese Sitzung */
  }
}
