import { createEmptySave, sanitizeSave, type SaveData } from './SaveData';
import type { DayKey } from './dates';

/**
 * Speichert den Spielstand in localStorage. Fällt still auf den Arbeitsspeicher zurück,
 * falls localStorage nicht verfügbar ist (z.B. privater Modus mancher Browser).
 */
export class Store {
  private memory: string | null = null;

  constructor(private readonly key = 'habit-dorf:save') {}

  load(today: DayKey): SaveData {
    const text = this.read();
    if (!text) return createEmptySave(today);
    try {
      return sanitizeSave(JSON.parse(text), today);
    } catch {
      // Unlesbarer Stand: Sicherung behalten, neu starten
      this.write(`${this.key}:corrupt`, text);
      return createEmptySave(today);
    }
  }

  save(data: SaveData): void {
    this.write(this.key, JSON.stringify(data));
  }

  /** Roh-JSON für die Sicherung. */
  exportJson(data: SaveData): string {
    return JSON.stringify({ app: 'habit-dorf', exportedAt: new Date().toISOString(), save: data }, null, 2);
  }

  /** Liest eine Sicherung; wirft bei ungültigem Inhalt. */
  parseImport(text: string, today: DayKey): SaveData {
    const raw = JSON.parse(text);
    const save = raw?.app === 'habit-dorf' ? raw.save : raw;
    if (!save || save.version !== 1) throw new Error('Keine gültige Sicherung');
    return sanitizeSave(save, today);
  }

  clear(): void {
    try {
      localStorage.removeItem(this.key);
    } catch {
      this.memory = null;
    }
  }

  private read(): string | null {
    try {
      return localStorage.getItem(this.key);
    } catch {
      return this.memory;
    }
  }

  private write(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      if (key === this.key) this.memory = value;
    }
  }
}
