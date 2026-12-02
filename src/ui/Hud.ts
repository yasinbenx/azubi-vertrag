import { isTouch } from '../core/device';

/** Minimales HUD: Level/XP oben, Interaktions-Button rechts (nur Touch), Toast-Meldungen. */
export class Hud {
  private levelEl: HTMLElement;
  private xpFill: HTMLElement;
  private toastEl: HTMLElement;
  private toastTimer = 0;
  private promptEl: HTMLElement;
  private areaEl: HTMLElement;
  private areaTimer = 0;
  readonly interactButton: HTMLButtonElement;
  readonly settingsButton: HTMLButtonElement;
  readonly muteButton: HTMLButtonElement;
  private nextPrayerEl: HTMLElement;
  /** Container oben links (Level + Tagesübersicht). */
  readonly topEl: HTMLElement;

  constructor(root: HTMLElement) {
    const top = document.createElement('div');
    top.className = 'hud-top';
    this.topEl = top;
    top.innerHTML = `
      <div class="hud-card">
        <div class="hud-level">Lv <span>1</span></div>
        <div class="hud-xp"><div class="hud-xp-fill"></div></div>
      </div>`;
    root.appendChild(top);
    this.levelEl = top.querySelector('.hud-level span')!;
    this.xpFill = top.querySelector('.hud-xp-fill')!;

    this.nextPrayerEl = document.createElement('div');
    this.nextPrayerEl.className = 'next-prayer';
    top.appendChild(this.nextPrayerEl);

    this.settingsButton = document.createElement('button');
    this.settingsButton.className = 'settings-btn';
    this.settingsButton.setAttribute('aria-label', 'Einstellungen');
    this.settingsButton.textContent = '⚙';
    root.appendChild(this.settingsButton);

    this.muteButton = document.createElement('button');
    this.muteButton.className = 'settings-btn mute-btn';
    this.muteButton.setAttribute('aria-label', 'Ton an/aus');
    this.muteButton.textContent = '🔊';
    root.appendChild(this.muteButton);

    this.interactButton = document.createElement('button');
    this.interactButton.className = 'interact-btn';
    this.interactButton.setAttribute('aria-label', 'Interagieren');
    this.interactButton.innerHTML = '<span>✦</span>';
    if (!isTouch) this.interactButton.classList.add('desktop');
    root.appendChild(this.interactButton);

    this.promptEl = document.createElement('div');
    this.promptEl.className = isTouch ? 'prompt touch' : 'prompt';
    root.appendChild(this.promptEl);

    this.areaEl = document.createElement('div');
    this.areaEl.className = 'area-banner';
    root.appendChild(this.areaEl);

    this.toastEl = document.createElement('div');
    this.toastEl.className = 'toast';
    root.appendChild(this.toastEl);

    if (!isTouch) {
      const hint = document.createElement('div');
      hint.className = 'hint';
      hint.textContent = 'WASD / Pfeiltasten: laufen · E: interagieren';
      root.appendChild(hint);
    }
  }

  setLevel(level: number, xpFraction: number): void {
    this.levelEl.textContent = String(level);
    this.levelEl.parentElement!.title = `Level ${level}`;
    this.xpFill.style.width = `${Math.round(Math.max(0, Math.min(1, xpFraction)) * 100)}%`;
  }

  setMuted(m: boolean): void {
    this.muteButton.textContent = m ? '🔇' : '🔊';
  }

  /** Kleine Zeile: nächstes Gebet mit Uhrzeit und Countdown. */
  setNextPrayer(text: string): void {
    this.nextPrayerEl.textContent = text;
  }

  /** Zeigt, was man am aktuellen Punkt tun kann (null = nichts in Reichweite). */
  setPrompt(text: string | null): void {
    if (text) {
      this.promptEl.innerHTML = isTouch ? escapeHtml(text) : `<kbd>E</kbd> ${escapeHtml(text)}`;
      this.promptEl.classList.add('show');
      this.interactButton.classList.add('ready');
    } else {
      this.promptEl.classList.remove('show');
      this.interactButton.classList.remove('ready');
    }
  }

  /** Großes, sanft ein- und ausblendendes Banner (Ortsname, Level-Up …). */
  showBanner(name: string): void {
    this.areaEl.textContent = name;
    this.areaEl.classList.remove('show');
    void this.areaEl.offsetWidth; // Animation neu starten
    this.areaEl.classList.add('show');
    clearTimeout(this.areaTimer);
    this.areaTimer = window.setTimeout(() => this.areaEl.classList.remove('show'), 1800);
  }

  toast(text: string, ms = 2200): void {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('show'), ms);
  }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
