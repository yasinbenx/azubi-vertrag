/**
 * Optionale App-Sperre per PIN. Die PIN wird nur als gesalzener SHA-256-Hash gespeichert.
 * Hinweis: Das ist ein Sichtschutz auf dem eigenen Gerät, keine Verschlüsselung der Daten.
 */
const SALT = 'habit-dorf:v1:';

export async function hashPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(SALT + pin);
  if (crypto?.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', data);
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback ohne SubtleCrypto (unsicherer Kontext): einfacher Hash
  let h = 2166136261;
  for (const b of data) h = Math.imul(h ^ b, 16777619);
  return `fnv:${(h >>> 0).toString(16)}`;
}

/** Vollbild-Sperre mit Zahlenfeld. `prompt` → löst mit der eingegebenen PIN auf. */
export class PinPad {
  private el: HTMLDivElement;
  private dots: HTMLElement;
  private msg: HTMLElement;
  private value = '';
  private resolve: ((pin: string) => void) | null = null;

  constructor(root: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'pin-lock';
    this.el.innerHTML = `
      <div class="pin-card">
        <div class="pin-title">🌙 Dorf</div>
        <div class="pin-msg"></div>
        <div class="pin-dots"></div>
        <div class="pin-keys">
          ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-k="${n}">${n}</button>`).join('')}
          <button data-k="back" aria-label="Löschen">⌫</button><button data-k="0">0</button><button data-k="ok" class="ok">✓</button>
        </div>
        <button class="pin-cancel" data-k="cancel">Abbrechen</button>
      </div>`;
    root.appendChild(this.el);
    this.dots = this.el.querySelector('.pin-dots')!;
    this.msg = this.el.querySelector('.pin-msg')!;
    this.el.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.el.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.addEventListener('click', () => this.key(b.dataset.k!)));
    window.addEventListener('keydown', (e) => {
      if (!this.isOpen) return;
      if (/^\d$/.test(e.key)) this.key(e.key);
      else if (e.key === 'Backspace') this.key('back');
      else if (e.key === 'Enter') this.key('ok');
      else return;
      e.preventDefault();
      e.stopImmediatePropagation();
    }, true);
  }

  get isOpen(): boolean {
    return this.el.classList.contains('open');
  }

  /** Zeigt das Zahlenfeld. `cancellable` = Abbrechen-Knopf (nicht beim Entsperren). */
  prompt(message: string, cancellable: boolean): Promise<string | null> {
    this.value = '';
    this.render();
    this.msg.textContent = message;
    this.el.classList.toggle('cancellable', cancellable);
    this.el.classList.add('open');
    return new Promise((res) => (this.resolve = res as (pin: string) => void));
  }

  shake(message: string): void {
    this.msg.textContent = message;
    this.value = '';
    this.render();
    this.el.querySelector('.pin-card')!.animate([{ transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'none' }], { duration: 250 });
  }

  close(): void {
    this.el.classList.remove('open');
  }

  private key(k: string): void {
    if (k === 'back') this.value = this.value.slice(0, -1);
    else if (k === 'cancel') {
      this.close();
      (this.resolve as ((v: string | null) => void) | null)?.(null);
      return;
    } else if (k === 'ok') {
      if (this.value.length >= 4) this.resolve?.(this.value);
      return;
    } else if (this.value.length < 8) this.value += k;
    this.render();
  }

  private render(): void {
    this.dots.textContent = this.value.length ? '●'.repeat(this.value.length) : '· · · ·';
  }
}
