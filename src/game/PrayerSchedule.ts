import { CalculationMethod, Coordinates, HighLatitudeRule, Madhab, PrayerTimes } from 'adhan';
import type { Settings } from '../data/Settings';

export type PrayerName = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export interface DayTimes {
  fajr: Date;
  sunrise: Date;
  dhuhr: Date;
  asr: Date;
  maghrib: Date;
  isha: Date;
}

/** Die fünf Gebete in Reihenfolge (IDs passen zu data/habits.ts). */
export const PRAYER_ORDER = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;

/** Berechnet Gebetszeiten (adhan) für den eingestellten Ort; cacht pro Kalendertag. */
export class PrayerSchedule {
  private cache = new Map<string, DayTimes>();

  constructor(private settings: Settings) {}

  update(settings: Settings): void {
    this.settings = settings;
    this.cache.clear();
  }

  get locationName(): string {
    return this.settings.location.name;
  }

  /** Zeiten für den lokalen Kalendertag von `date`. */
  timesFor(date: Date): DayTimes {
    const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    const hit = this.cache.get(key);
    if (hit) return hit;
    const s = this.settings;
    const coords = new Coordinates(s.location.lat, s.location.lng);
    const params = CalculationMethod[s.method]();
    params.madhab = s.hanafi ? Madhab.Hanafi : Madhab.Shafi;
    params.highLatitudeRule = HighLatitudeRule.recommended(coords);
    const pt = new PrayerTimes(coords, new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12), params);
    const times: DayTimes = { fajr: pt.fajr, sunrise: pt.sunrise, dhuhr: pt.dhuhr, asr: pt.asr, maghrib: pt.maghrib, isha: pt.isha };
    if (this.cache.size > 10) this.cache.clear();
    this.cache.set(key, times);
    return times;
  }

  /** Beginn eines Gebets am heutigen Tag. */
  startOf(prayer: PrayerName, now: Date): Date {
    return this.timesFor(now)[prayer];
  }

  /** Das nächste anstehende Gebet (ggf. Fajr von morgen). */
  next(now: Date): { id: (typeof PRAYER_ORDER)[number]; at: Date } {
    const t = this.timesFor(now);
    for (const id of PRAYER_ORDER) if (t[id] > now) return { id, at: t[id] };
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 12);
    return { id: 'fajr', at: this.timesFor(tomorrow).fajr };
  }

  /** Das aktuell laufende Gebet (null vor Fajr). */
  current(now: Date): (typeof PRAYER_ORDER)[number] | null {
    const t = this.timesFor(now);
    let cur: (typeof PRAYER_ORDER)[number] | null = null;
    for (const id of PRAYER_ORDER) if (t[id] <= now) cur = id;
    return cur;
  }
}

export function formatTime(d: Date): string {
  return d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
}

export function formatCountdown(ms: number): string {
  const min = Math.max(0, Math.round(ms / 60000));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}
