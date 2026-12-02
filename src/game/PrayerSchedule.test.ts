import { describe, expect, it } from 'vitest';
import { PrayerSchedule, PRAYER_ORDER } from './PrayerSchedule';
import type { Settings } from '../data/Settings';

const settings = (lat: number, lng: number): Settings => ({
  version: 1,
  location: { name: 'X', lat, lng, source: 'city' },
  method: 'MuslimWorldLeague',
  hanafi: false,
  prayerTimeGate: true,
  music: true,
  sound: true,
  pinHash: null,
  onboarded: true,
});

describe('PrayerSchedule', () => {
  it('liefert geordnete Zeiten – auch im Hochsommer in Hamburg (hohe Breite)', () => {
    const s = new PrayerSchedule(settings(53.55, 9.99));
    for (const d of [new Date(2026, 5, 21), new Date(2026, 11, 21), new Date(2026, 2, 29)]) {
      const t = s.timesFor(d);
      const seq = [t.fajr, t.sunrise, t.dhuhr, t.asr, t.maghrib, t.isha].map((x) => x.getTime());
      expect(seq.every((v) => Number.isFinite(v))).toBe(true);
      expect([...seq].sort((a, b) => a - b)).toEqual(seq);
    }
  });

  it('next/current wechseln korrekt, nach Isha kommt Fajr von morgen', () => {
    const s = new PrayerSchedule(settings(52.52, 13.405));
    const day = new Date(2026, 11, 2, 12);
    const t = s.timesFor(day);
    expect(s.current(new Date(t.fajr.getTime() - 60000))).toBeNull();
    expect(s.current(new Date(t.asr.getTime() + 60000))).toBe('asr');
    expect(s.next(new Date(t.asr.getTime() + 60000)).id).toBe('maghrib');
    const late = new Date(t.isha.getTime() + 3600000);
    const n = s.next(late);
    expect(n.id).toBe('fajr');
    expect(n.at.getTime()).toBeGreaterThan(late.getTime());
    expect(PRAYER_ORDER.length).toBe(5);
  });

  it('Hanafi-Asr ist später als Shafi-Asr', () => {
    const a = new PrayerSchedule(settings(52.52, 13.405)).timesFor(new Date(2026, 5, 1)).asr;
    const b = new PrayerSchedule({ ...settings(52.52, 13.405), hanafi: true }).timesFor(new Date(2026, 5, 1)).asr;
    expect(b.getTime()).toBeGreaterThan(a.getTime());
  });
});
