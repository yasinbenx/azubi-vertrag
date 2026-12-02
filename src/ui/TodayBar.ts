import { HABITS, type HabitDef } from '../data/habits';
import type { HabitTracker } from '../game/HabitTracker';

/** Symbol pro Gewohnheit in der Tagesübersicht. Gebete zeigen ihren Anfangsbuchstaben. */
export function habitIcon(h: HabitDef): string {
  if (h.kind === 'prayer') return h.name[0];
  return ({ quran: '📖', gym: '💪', oasis: '🌿' } as Record<string, string>)[h.id] ?? '✦';
}

/** Kleine Tagesübersicht unter der Level-Anzeige: welche Gewohnheiten heute erledigt sind. */
export class TodayBar {
  readonly el: HTMLButtonElement;
  private chips = new Map<string, HTMLElement>();

  constructor(parent: HTMLElement, onClick: () => void) {
    this.el = document.createElement('button');
    this.el.className = 'today-bar';
    this.el.setAttribute('aria-label', 'Tagesübersicht öffnen');
    for (const h of HABITS) {
      const chip = document.createElement('span');
      chip.className = `chip ${h.kind}`;
      chip.textContent = habitIcon(h);
      chip.title = h.name;
      this.chips.set(h.id, chip);
      this.el.appendChild(chip);
    }
    this.el.addEventListener('click', onClick);
    this.el.addEventListener('pointerdown', (e) => e.stopPropagation());
    parent.appendChild(this.el);
  }

  render(tracker: HabitTracker): void {
    for (const [id, chip] of this.chips) chip.classList.toggle('done', tracker.isDone(id));
  }
}
