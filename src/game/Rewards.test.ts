import { describe, expect, it } from 'vitest';
import { REWARDS, nextRewards, unlockedRewards } from './Rewards';

describe('Rewards', () => {
  it('schaltet bei 7/30/100 frei und hat pro Bereich drei Stufen', () => {
    for (const t of ['prayers', 'quran', 'gym', 'oasis']) {
      expect(REWARDS.filter((r) => r.track === t).map((r) => r.days)).toEqual([7, 30, 100]);
    }
    const u = unlockedRewards({ prayers: 7, quran: 30, gym: 6, oasis: 100 });
    expect([...u].sort()).toEqual(['birds', 'butterflies', 'carpet', 'cat', 'ducks', 'pomegranate', 'vest'].filter((id) => id !== 'carpet').sort());
  });

  it('zeigt die nächste Belohnung je Bereich', () => {
    const n = nextRewards({ prayers: 3, quran: 30, gym: 120, oasis: 0 });
    expect(n.map((x) => x.reward.id)).toEqual(['cat', 'carpet', 'butterflies']);
  });
});
