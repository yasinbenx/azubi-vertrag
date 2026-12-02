import { describe, expect, it } from 'vitest';
import { HabitTracker, ALL_PRAYERS_BONUS } from './HabitTracker';
import { createEmptySave, sanitizeSave, type SaveData } from '../data/SaveData';
import { addDays, dayKey, diffDays } from '../data/dates';
import { levelFromXp } from './levels';

/** Tracker mit steuerbarer Uhr. */
function setup(start = new Date(2026, 2, 27, 21, 0)) {
  let now = new Date(start);
  const saved: SaveData[] = [];
  const data = createEmptySave(dayKey(now));
  const t = new HabitTracker(data, (d) => saved.push(JSON.parse(JSON.stringify(d))), () => now);
  const advance = (days: number, hour = 12) => {
    now = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, hour, 0);
  };
  return { t, data, saved, advance, setNow: (d: Date) => (now = d) };
}

describe('dates', () => {
  it('rechnet über Sommerzeit-Wechsel korrekt', () => {
    // 29.03.2026: Zeitumstellung in Europa
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
    expect(diffDays('2026-03-28', '2026-03-31')).toBe(3);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
  });
});

describe('HabitTracker', () => {
  it('hakt ab, vergibt XP und verhindert doppeltes Abhaken', () => {
    const { t, saved } = setup();
    const r = t.check('quran');
    expect(r?.xp).toBe(15);
    expect(t.isDone('quran')).toBe(true);
    expect(t.check('quran')).toBeNull();
    expect(t.xp).toBe(15);
    expect(saved.length).toBe(1);
  });

  it('zählt Serien über Tage und bricht nach verpasstem Tag ab', () => {
    const { t, advance } = setup();
    t.check('gym');
    advance(1);
    expect(t.streak('gym')).toMatchObject({ current: 1, doneToday: false, daysMissed: 0 });
    t.check('gym');
    advance(1);
    t.check('gym');
    expect(t.streak('gym')).toMatchObject({ current: 3, best: 3 });
    advance(2); // einen Tag ausgelassen
    expect(t.streak('gym')).toMatchObject({ current: 0, best: 3, daysMissed: 1 });
    t.check('gym');
    expect(t.streak('gym')).toMatchObject({ current: 1, best: 3 });
  });

  it('Tageswechsel um Mitternacht setzt "heute erledigt" zurück', () => {
    const { t, setNow } = setup(new Date(2026, 5, 10, 23, 59));
    t.check('fajr');
    let fired = 0;
    t.onChange(() => fired++);
    expect(t.tickDay()).toBe(false);
    setNow(new Date(2026, 5, 11, 0, 0, 5));
    expect(t.tickDay()).toBe(true);
    expect(fired).toBe(1);
    expect(t.isDone('fajr')).toBe(false);
    expect(t.streak('fajr').current).toBe(1);
  });

  it('Bonus für alle 5 Gebete und exaktes Rückgängigmachen', () => {
    const { t } = setup();
    for (const p of ['fajr', 'dhuhr', 'asr', 'maghrib']) expect(t.check(p)?.allPrayersBonus).toBe(false);
    const last = t.check('isha')!;
    expect(last.allPrayersBonus).toBe(true);
    expect(last.xp).toBe(10 + ALL_PRAYERS_BONUS);
    expect(t.xp).toBe(50 + ALL_PRAYERS_BONUS);
    expect(t.uncheck('isha')).toBe(true);
    expect(t.xp).toBe(40);
    expect(t.uncheck('isha')).toBe(false);
  });

  it('Rückgängig korrigiert den Bestwert', () => {
    const { t } = setup();
    t.check('quran');
    expect(t.streak('quran').best).toBe(1);
    t.uncheck('quran');
    expect(t.streak('quran').best).toBe(0);
  });

  it('Oase: Tage seit Start zählen, Neustart bewahrt Denkmal', () => {
    const { t, advance } = setup();
    advance(5);
    expect(t.streak('oasis').current).toBe(5);
    t.check('oasis');
    expect(t.isDone('oasis')).toBe(true);
    advance(3);
    // Nicht reingeschaut ≠ Rückfall: Serie läuft weiter
    expect(t.streak('oasis')).toMatchObject({ current: 8, daysMissed: 0 });
    t.check('oasis');
    const xpBefore = t.xp;
    t.restart('oasis');
    expect(t.streak('oasis')).toMatchObject({ current: 0, best: 8, doneToday: false });
    expect(t.xp).toBeLessThan(xpBefore);
    advance(2);
    expect(t.streak('oasis')).toMatchObject({ current: 2, best: 8 });
  });

  it('Serienbonus ist gedeckelt', () => {
    const { t, advance } = setup();
    let last = 0;
    for (let i = 0; i < 20; i++) {
      last = t.check('quran')!.xp;
      advance(1);
    }
    expect(last).toBe(15 + 10);
  });
});

describe('levels & save data', () => {
  it('Level-Kurve', () => {
    expect(levelFromXp(0)).toEqual({ level: 1, xpInLevel: 0, xpNeeded: 60 });
    expect(levelFromXp(60).level).toBe(2);
    expect(levelFromXp(60 + 90).level).toBe(3);
  });

  it('repariert kaputte Daten, statt alles zu verwerfen', () => {
    const s = sanitizeSave(
      { version: 1, createdDay: 'x', xp: -5, log: { '2026-01-01': { fajr: { xp: 10, at: 1 }, bad: {} }, nope: {} }, best: { gym: 4 }, since: { oasis: 'kaputt' } },
      '2026-02-01',
    );
    expect(s.createdDay).toBe('2026-02-01');
    expect(s.xp).toBe(0);
    expect(Object.keys(s.log)).toEqual(['2026-01-01']);
    expect(Object.keys(s.log['2026-01-01'])).toEqual(['fajr']);
    expect(s.best.gym).toBe(4);
    expect(s.since.oasis).toBeUndefined();
  });
});
