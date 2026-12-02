import { describe, expect, it } from 'vitest';
import { HabitTracker } from './HabitTracker';
import { computeVisuals } from './WorldProgress';
import { createEmptySave } from '../data/SaveData';
import { dayKey } from '../data/dates';

function setup() {
  let now = new Date(2026, 0, 10, 12);
  const t = new HabitTracker(createEmptySave(dayKey(now)), () => {}, () => now);
  const advance = (d: number) => (now = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, 12));
  return { t, advance };
}

describe('computeVisuals', () => {
  it('Lichtturm wird mit der Serie heller und dimmt bei Pausen, aber nicht auf null', () => {
    const { t, advance } = setup();
    const start = computeVisuals(t).towerGlow;
    for (let i = 0; i < 14; i++) {
      t.check('quran');
      advance(1);
    }
    const high = computeVisuals(t).towerGlow;
    expect(high).toBeGreaterThan(start + 0.5);
    advance(5);
    const dim = computeVisuals(t).towerGlow;
    expect(dim).toBeLessThan(high);
    expect(dim).toBeGreaterThan(start);
  });

  it('Oase blüht mit der Zeit, welkt ohne Pflege und behält nach Neubeginn einen Rest', () => {
    const { t, advance } = setup();
    t.check('oasis');
    advance(20);
    const v = computeVisuals(t);
    expect(v.bloom).toBeGreaterThan(0.7);
    expect(v.wilt).toBeGreaterThan(0.3);
    t.restart('oasis');
    const after = computeVisuals(t);
    expect(after.bloom).toBeGreaterThan(0.15);
    expect(after.bloom).toBeLessThan(v.bloom);
  });

  it('Kraft wächst mit Trainingseinheiten', () => {
    const { t, advance } = setup();
    expect(computeVisuals(t).strength).toBe(0);
    for (let i = 0; i < 30; i++) {
      t.check('gym');
      advance(1);
    }
    expect(computeVisuals(t).strength).toBeGreaterThan(0.6);
  });

  it('Gebete: Staub bei verpassten Tagen, Set-Serie fürs Denkmal', () => {
    const { t, advance } = setup();
    for (let d = 0; d < 3; d++) {
      for (const p of ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']) t.check(p);
      advance(1);
    }
    t.check('fajr');
    expect(computeVisuals(t).allPrayers).toBe(false);
    advance(3);
    const v = computeVisuals(t);
    expect(v.records.prayers).toBe(3);
    expect(v.prayers[1].dust).toBeGreaterThan(v.prayers[0].dust);
  });
});
