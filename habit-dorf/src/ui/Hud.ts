import { isTouch } from '../core/device';

/** Minimales HUD: Level/XP oben, Interaktions-Button rechts (nur Touch), Toast-Meldungen. */
export class Hud {
  private levelEl: HTMLElement;
  private xpFill: HTMLElement;
  private toastEl: HTMLElement;
  private toastTimer = 0;
  readonly interactButton: HTMLButtonElement;

  constructor(root: HTMLElement) {
    const top = document.createElement('div');
    top.className = 'hud-top';
    top.innerHTML = `
      <div class="hud-card">
        <div class="hud-level">Lv <span>1</span></div>
        <div class="hud-xp"><div class="hud-xp-fill"></div></div>
      </div>`;
    root.appendChild(top);
    this.levelEl = top.querySelector('.hud-level span')!;
    this.xpFill = top.querySelector('.hud-xp-fill')!;

    this.interactButton = document.createElement('button');
    this.interactButton.className = 'interact-btn';
    this.interactButton.setAttribute('aria-label', 'Interagieren');
    this.interactButton.innerHTML = '<span>✦</span>';
    if (!isTouch) this.interactButton.classList.add('desktop');
    root.appendChild(this.interactButton);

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
    this.xpFill.style.width = `${Math.round(Math.max(0, Math.min(1, xpFraction)) * 100)}%`;
  }

  toast(text: string, ms = 2200): void {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('show'), ms);
  }
}
