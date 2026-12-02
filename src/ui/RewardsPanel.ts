import { REWARDS, nextRewards, type RewardDef } from '../game/Rewards';
import type { WorldVisuals } from '../game/WorldProgress';
import type { Panel } from './Panel';

const TRACK_NAMES: Record<RewardDef['track'], string> = { prayers: 'Alle 5 Gebete', quran: 'Quran', gym: 'Training', oasis: 'Oase' };

/** Übersicht der Belohnungen (freigeschaltet/gesperrt + Fortschritt zur nächsten). */
export function openRewardsPanel(panel: Panel, records: WorldVisuals['records'], unlocked: Set<string>, back: () => void): void {
  const next = nextRewards(records);
  const progress = next
    .map(({ reward, current }) => {
      const pct = Math.round((current / reward.days) * 100);
      return `<div class="rw-next"><span>${reward.icon} ${reward.name}</span><small>${TRACK_NAMES[reward.track]}: ${current}/${reward.days} Tage</small>
        <div class="rw-bar"><div style="width:${pct}%"></div></div></div>`;
    })
    .join('');
  const grid = REWARDS.map((r) => {
    const ok = unlocked.has(r.id);
    return `<div class="rw ${ok ? 'ok' : ''}" title="${r.description}"><div class="rw-icon">${ok ? r.icon : '🔒'}</div>
      <div class="rw-name">${r.name}</div><div class="rw-days">${r.days} Tage</div></div>`;
  }).join('');
  panel.open({
    title: 'Belohnungen',
    html: `<p class="soft">Erreiche Rekorde von 7, 30 und 100 Tagen. Freigeschaltetes bleibt für immer.</p>
      ${progress ? `<div class="rw-progress">${progress}</div>` : ''}<div class="rw-grid">${grid}</div>`,
    buttons: [
      { label: 'Zurück', kind: 'ghost', onClick: back },
      { label: 'Schließen', kind: 'primary', onClick: () => panel.close() },
    ],
  });
}
