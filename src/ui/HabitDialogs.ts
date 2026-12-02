import { HABITS, habitById, PRAYERS, type HabitDef } from '../data/habits';
import type { CheckResult, HabitTracker } from '../game/HabitTracker';
import type { Hud } from './Hud';
import type { Panel, PanelButton } from './Panel';
import { habitIcon } from './TodayBar';

/**
 * Ablauf beim Interagieren mit einem Ort:
 * - tägliche Gewohnheiten/Gebete: ein Tipp hakt sofort ab; ist es schon erledigt, öffnet sich eine Karte (mit Rückgängig)
 * - Enthaltsamkeit (Oase): immer eine Karte mit "Heute geschafft" / "Neu beginnen"
 */
export class HabitDialogs {
  /** Wird nach erfolgreichem Abhaken aufgerufen (für Effekte, Sounds …). */
  onChecked: ((r: CheckResult) => void) | null = null;

  /**
   * Optional: prüft, ob ein Gebet schon abgehakt werden darf (Gebetszeit begonnen).
   * Gibt die Startzeit zurück, wenn es noch zu früh ist.
   */
  prayerGate: ((habitId: string) => Date | null) | null = null;
  /** Öffnet die Belohnungsübersicht (vom Spiel gesetzt). */
  openRewards: (() => void) | null = null;

  constructor(private tracker: HabitTracker, private panel: Panel, private hud: Hud) {}

  interact(habitId: string): void {
    const habit = habitById(habitId);
    if (habit.kind === 'abstinence') return this.openAbstinence(habit);
    if (this.tracker.isDone(habit.id)) return this.openDone(habit);
    const startsAt = habit.kind === 'prayer' ? this.prayerGate?.(habit.id) : null;
    if (startsAt) return this.openTooEarly(habit, startsAt);
    this.doCheck(habit);
  }

  private doCheck(habit: HabitDef): void {
    const r = this.tracker.check(habit.id);
    if (!r) return;
    const streak = r.streak > 1 ? ` · 🔥 ${r.streak} Tage` : '';
    this.hud.toast(`${habit.name} ✓  +${r.xp} XP${streak}`);
    if (r.allPrayersBonus) {
      setTimeout(() => this.hud.showBanner('Alle 5 Gebete ✨'), 400);
    }
    if (r.levelAfter > r.levelBefore) {
      setTimeout(() => this.hud.showBanner(`Level ${r.levelAfter}!`), r.allPrayersBonus ? 2300 : 300);
    }
    this.onChecked?.(r);
  }

  private openTooEarly(habit: HabitDef, startsAt: Date): void {
    const time = startsAt.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    const min = Math.max(1, Math.round((startsAt.getTime() - Date.now()) / 60000));
    const wait = min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
    this.panel.open({
      title: `${habit.name} – noch nicht`,
      html: `<p>Die Zeit für <b>${habit.name}</b> beginnt heute um <b>${time}</b> (in ${wait}).</p>
        <p class="soft">Die Laterne wartet auf dich. 🏮</p>`,
      buttons: [{ label: 'Okay', kind: 'primary', onClick: () => this.panel.close() }],
    });
  }

  private streakLine(habit: HabitDef): string {
    const s = this.tracker.streak(habit.id);
    const unit = (n: number) => (n === 1 ? 'Tag' : 'Tage');
    return `<div class="stats">
      <div><b>🔥 ${s.current}</b><span>${unit(s.current)} Serie</span></div>
      <div><b>🏆 ${s.best}</b><span>Rekord</span></div>
      <div><b>✓ ${s.total}</b><span>insgesamt</span></div>
    </div>`;
  }

  private openDone(habit: HabitDef): void {
    this.panel.open({
      title: `${habit.name} ✓`,
      html: `<p>Heute schon erledigt – schön! 🌙</p>${this.streakLine(habit)}`,
      buttons: [
        { label: 'Weiter', kind: 'primary', onClick: () => this.panel.close() },
        {
          label: 'Rückgängig',
          kind: 'ghost',
          onClick: () => {
            this.tracker.uncheck(habit.id);
            this.panel.close();
            this.hud.toast(`${habit.name} zurückgesetzt`);
          },
        },
      ],
    });
  }

  private openAbstinence(habit: HabitDef): void {
    const done = this.tracker.isDone(habit.id);
    const s = this.tracker.streak(habit.id);
    const buttons: PanelButton[] = done
      ? [{ label: 'Weiter', kind: 'primary', onClick: () => this.panel.close() }]
      : [{ label: 'Heute geschafft 🌿', kind: 'primary', onClick: () => { this.panel.close(); this.doCheck(habit); } }];
    buttons.push({ label: 'Neu beginnen', kind: 'ghost', onClick: () => this.confirmRestart(habit) });
    this.panel.open({
      title: habit.name,
      html: `<p>${done ? 'Heute schon gepflegt ✓' : 'Die Oase wächst mit jedem Tag.'}</p>
        <div class="big-number">Tag ${s.current}</div>${this.streakLine(habit)}`,
      buttons,
    });
  }

  private confirmRestart(habit: HabitDef): void {
    this.panel.open({
      title: 'Neu beginnen?',
      html: `<p>Die Serie startet wieder bei Tag 0. Dein Rekord von <b>${this.tracker.streak(habit.id).best}</b> Tagen bleibt als Denkmal erhalten.</p><p class="soft">Jeder Neuanfang zählt. 🤍</p>`,
      buttons: [
        {
          label: 'Neu beginnen',
          kind: 'danger',
          onClick: () => {
            this.tracker.restart(habit.id);
            this.panel.close();
            this.hud.toast('Neuer Anfang – du schaffst das 🌱');
          },
        },
        { label: 'Abbrechen', kind: 'ghost', onClick: () => this.openAbstinence(habit) },
      ],
    });
  }

  /** Übersicht über alle Gewohnheiten des Tages. */
  openToday(): void {
    const t = this.tracker;
    const lvl = t.level();
    const row = (h: HabitDef) => {
      const s = t.streak(h.id);
      const done = t.isDone(h.id);
      const sub = h.kind === 'abstinence' ? `Tag ${s.current}` : `🔥 ${s.current}`;
      return `<li class="${done ? 'done' : ''}"><span class="chip ${h.kind} ${done ? 'done' : ''}">${habitIcon(h)}</span>
        <span class="name">${h.name}</span><span class="sub">${sub} · 🏆 ${s.best}</span><span class="mark">${done ? '✓' : ''}</span></li>`;
    };
    const prayersDone = PRAYERS.filter((p) => t.isDone(p.id)).length;
    this.panel.open({
      title: 'Heute',
      html: `<p class="soft">Level ${lvl.level} · ${lvl.xpInLevel}/${lvl.xpNeeded} XP · Gebete ${prayersDone}/5</p>
        <ul class="habit-list">${HABITS.map(row).join('')}</ul>`,
      buttons: [
        { label: '🎁 Belohnungen', kind: 'ghost', onClick: () => this.openRewards?.() },
        { label: 'Schließen', kind: 'primary', onClick: () => this.panel.close() },
      ],
    });
  }
}
