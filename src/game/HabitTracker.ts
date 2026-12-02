import { HABITS, PRAYERS, habitById, type HabitDef } from '../data/habits';
import { addDays, dayKey, diffDays, type DayKey } from '../data/dates';
import type { SaveData } from '../data/SaveData';
import { levelFromXp, type LevelInfo } from './levels';

export interface StreakInfo {
  /** Aktuelle Serie in Tagen. */
  current: number;
  /** Längste Serie aller Zeiten (Denkmal). */
  best: number;
  doneToday: boolean;
  /** Verpasste Tage seit dem letzten Abhaken (0 = alles im Takt) – für Welken in Meilenstein 4. */
  daysMissed: number;
  /** Wie oft insgesamt erledigt. */
  total: number;
}

export interface CheckResult {
  habit: HabitDef;
  xp: number;
  streak: number;
  allPrayersBonus: boolean;
  levelBefore: number;
  levelAfter: number;
}

/** XP-Regeln */
const BASE_XP: Record<HabitDef['kind'], number> = { prayer: 10, daily: 15, abstinence: 15 };
const MAX_STREAK_BONUS = 10;
export const ALL_PRAYERS_BONUS = 25;

/**
 * Die gesamte Abhak-Logik – unabhängig von Szene und UI, daher gut testbar.
 * `now` ist injizierbar, damit Tageswechsel und Tests ohne echte Uhr funktionieren.
 */
export class HabitTracker {
  private listeners = new Set<() => void>();
  private currentDay: DayKey;

  constructor(
    private data: SaveData,
    private persist: (data: SaveData) => void,
    private now: () => Date = () => new Date(),
    readonly habits: readonly HabitDef[] = HABITS,
  ) {
    this.currentDay = this.today();
    for (const h of habits) {
      if (h.kind === 'abstinence' && !data.since[h.id]) data.since[h.id] = data.createdDay;
      this.updateBest(h.id);
    }
  }

  today(): DayKey {
    return dayKey(this.now());
  }

  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** Regelmäßig aufrufen: meldet einen Tageswechsel (Mitternacht) an alle Zuhörer. */
  tickDay(): boolean {
    const t = this.today();
    if (t === this.currentDay) return false;
    this.currentDay = t;
    for (const h of this.habits) this.updateBest(h.id);
    this.emit();
    return true;
  }

  /** Kopie des Spielstands (für Sicherung). */
  snapshot(): SaveData {
    return JSON.parse(JSON.stringify(this.data));
  }

  get xp(): number {
    return this.data.xp;
  }

  level(): LevelInfo {
    return levelFromXp(this.data.xp);
  }

  isDone(id: string, day: DayKey = this.today()): boolean {
    return !!this.data.log[day]?.[id];
  }

  doneTodayCount(): number {
    return this.habits.filter((h) => this.isDone(h.id)).length;
  }

  allPrayersDone(day: DayKey = this.today()): boolean {
    return PRAYERS.every((p) => this.isDone(p.id, day));
  }

  streak(id: string): StreakInfo {
    const habit = habitById(id);
    const today = this.today();
    const doneToday = this.isDone(id, today);
    const total = Object.values(this.data.log).filter((e) => e[id]).length;

    if (habit.kind === 'abstinence') {
      const since = this.data.since[id] ?? this.data.createdDay;
      const current = Math.max(0, diffDays(since, today));
      return { current, best: Math.max(current, this.data.best[id] ?? 0), doneToday, daysMissed: 0, total };
    }

    let day = doneToday ? today : addDays(today, -1);
    let current = 0;
    while (this.isDone(id, day)) {
      current++;
      day = addDays(day, -1);
    }
    const last = this.lastDone(id);
    const daysMissed = last ? Math.max(0, diffDays(last, today) - 1) : 0;
    return { current, best: Math.max(current, this.data.best[id] ?? 0), doneToday, daysMissed, total };
  }

  /** Hakt eine Gewohnheit für heute ab. Gibt null zurück, wenn sie schon erledigt war. */
  check(id: string): CheckResult | null {
    const habit = habitById(id);
    const today = this.today();
    if (this.isDone(id, today)) return null;
    const levelBefore = this.level().level;

    // Serie inkl. heute, für den Serienbonus
    const prev = this.streak(id).current;
    const streak = habit.kind === 'abstinence' ? prev : prev + 1;
    let xp = BASE_XP[habit.kind] + Math.min(Math.max(streak - 1, 0), MAX_STREAK_BONUS);

    (this.data.log[today] ??= {})[id] = { xp: 0, at: this.now().getTime() };
    const allPrayersBonus = habit.kind === 'prayer' && this.allPrayersDone(today);
    if (allPrayersBonus) xp += ALL_PRAYERS_BONUS;
    this.data.log[today][id].xp = xp;
    this.data.xp += xp;
    this.updateBest(id);
    this.save();
    return { habit, xp, streak, allPrayersBonus, levelBefore, levelAfter: this.level().level };
  }

  /** Macht das heutige Abhaken rückgängig (zieht genau die vergebenen XP wieder ab). */
  uncheck(id: string): boolean {
    const today = this.today();
    const entry = this.data.log[today]?.[id];
    if (!entry) return false;
    this.data.xp = Math.max(0, this.data.xp - entry.xp);
    delete this.data.log[today][id];
    if (!Object.keys(this.data.log[today]).length) delete this.data.log[today];
    // Bei täglichen Gewohnheiten ist das Log die Wahrheit → Bestwert exakt neu berechnen
    if (habitById(id).kind !== 'abstinence') this.data.best[id] = this.longestRunInLog(id);
    this.save();
    return true;
  }

  /** Enthaltsamkeit: Serie neu beginnen. Die bisher längste Serie bleibt als Denkmal erhalten. */
  restart(id: string): void {
    const today = this.today();
    const info = this.streak(id);
    this.data.best[id] = Math.max(this.data.best[id] ?? 0, info.current);
    this.data.since[id] = today;
    if (this.isDone(id, today)) {
      this.uncheck(id);
      return;
    }
    this.save();
  }

  /** Serie der Tage, an denen alle 5 Gebete erledigt wurden. */
  prayerSetStreak(): { current: number; best: number; doneToday: boolean } {
    const today = this.today();
    const doneToday = this.allPrayersDone(today);
    let day = doneToday ? today : addDays(today, -1);
    let current = 0;
    while (this.allPrayersDone(day)) {
      current++;
      day = addDays(day, -1);
    }
    const days = Object.keys(this.data.log).filter((d) => this.allPrayersDone(d)).sort();
    let best = 0;
    let run = 0;
    let prev: DayKey | null = null;
    for (const d of days) {
      run = prev && diffDays(prev, d) === 1 ? run + 1 : 1;
      best = Math.max(best, run);
      prev = d;
    }
    return { current, best: Math.max(best, current), doneToday };
  }

  /** Tage seit dem letzten Abhaken (0 = heute). null = noch nie. */
  daysSinceDone(id: string): number | null {
    const last = this.lastDone(id);
    return last ? diffDays(last, this.today()) : null;
  }

  /** Merkt sich, dass eine Belohnung angekündigt wurde. Liefert true, wenn sie neu war. */
  markRewardSeen(id: string): boolean {
    if (this.data.rewardsSeen.includes(id)) return false;
    this.data.rewardsSeen.push(id);
    this.persist(this.data);
    return true;
  }

  private lastDone(id: string): DayKey | null {
    let last: DayKey | null = null;
    for (const day of Object.keys(this.data.log)) {
      if (this.data.log[day][id] && (!last || day > last)) last = day;
    }
    return last;
  }

  private longestRunInLog(id: string): number {
    const days = Object.keys(this.data.log).filter((d) => this.data.log[d][id]).sort();
    let best = 0;
    let run = 0;
    let prev: DayKey | null = null;
    for (const d of days) {
      run = prev && diffDays(prev, d) === 1 ? run + 1 : 1;
      best = Math.max(best, run);
      prev = d;
    }
    return best;
  }

  private updateBest(id: string): void {
    const cur = this.streak(id).current;
    if (cur > (this.data.best[id] ?? 0)) this.data.best[id] = cur;
  }

  private save(): void {
    this.persist(this.data);
    this.emit();
  }

  private emit(): void {
    for (const fn of this.listeners) fn();
  }
}
