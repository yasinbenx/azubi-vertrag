export interface PanelButton {
  label: string;
  kind?: 'primary' | 'ghost' | 'danger';
  onClick: () => void;
}

export interface PanelContent {
  title: string;
  /** Vertrauenswürdiges HTML (wird nur aus eigenen Strings gebaut). */
  html: string;
  buttons?: PanelButton[];
}

/** Kleine Karte am unteren Bildschirmrand (Bottom-Sheet). Das Spiel bleibt dahinter sichtbar. */
export class Panel {
  private el: HTMLDivElement;
  private titleEl: HTMLElement;
  private bodyEl: HTMLElement;
  private buttonsEl: HTMLElement;
  private primary: PanelButton | null = null;
  onClose: (() => void) | null = null;

  constructor(root: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'panel';
    this.el.innerHTML = `
      <button class="panel-close" aria-label="Schließen">✕</button>
      <div class="panel-title"></div>
      <div class="panel-body"></div>
      <div class="panel-buttons"></div>`;
    root.appendChild(this.el);
    this.titleEl = this.el.querySelector('.panel-title')!;
    this.bodyEl = this.el.querySelector('.panel-body')!;
    this.buttonsEl = this.el.querySelector('.panel-buttons')!;
    this.el.querySelector('.panel-close')!.addEventListener('click', () => this.close());
    // Touch-Events nicht ans Spiel (Joystick) durchreichen
    this.el.addEventListener('pointerdown', (e) => e.stopPropagation());
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.isOpen) this.close();
    });
  }

  /** Inhalt der offenen Karte (für eigene Event-Listener nach `open`). */
  get body(): HTMLElement {
    return this.bodyEl;
  }

  get isOpen(): boolean {
    return this.el.classList.contains('open');
  }

  open(content: PanelContent): void {
    this.titleEl.textContent = content.title;
    this.bodyEl.innerHTML = content.html;
    this.buttonsEl.innerHTML = '';
    this.primary = null;
    for (const b of content.buttons ?? []) {
      const btn = document.createElement('button');
      btn.className = `pbtn ${b.kind ?? 'ghost'}`;
      btn.textContent = b.label;
      btn.addEventListener('click', () => b.onClick());
      this.buttonsEl.appendChild(btn);
      if (b.kind === 'primary' && !this.primary) this.primary = b;
    }
    this.el.classList.add('open');
  }

  /** Für Tastatur (E/Enter): primären Knopf auslösen, sonst schließen. */
  activatePrimary(): void {
    if (this.primary) this.primary.onClick();
    else this.close();
  }

  close(): void {
    if (!this.isOpen) return;
    this.el.classList.remove('open');
    this.onClose?.();
  }
}
