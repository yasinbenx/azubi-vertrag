/**
 * Virtueller Joystick (links). Erscheint dort, wo der Daumen die linke Bildschirmhälfte berührt;
 * im Ruhezustand sitzt er unten links als sanfter Hinweis.
 */
export class Joystick {
  readonly zone: HTMLDivElement;
  private base: HTMLDivElement;
  private knob: HTMLDivElement;
  private pointerId: number | null = null;
  private origin = { x: 0, y: 0 };
  private value = { x: 0, y: 0 };
  private readonly radius = 56;

  constructor(parent: HTMLElement) {
    this.zone = el('div', 'joy-zone');
    this.base = el('div', 'joy-base');
    this.knob = el('div', 'joy-knob');
    this.base.appendChild(this.knob);
    this.zone.appendChild(this.base);
    parent.appendChild(this.zone);

    this.zone.addEventListener('pointerdown', this.onDown);
    window.addEventListener('pointermove', this.onMove, { passive: false });
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onUp);
  }

  private onDown = (e: PointerEvent) => {
    if (this.pointerId !== null) return;
    this.pointerId = e.pointerId;
    this.origin = { x: e.clientX, y: e.clientY };
    this.base.classList.add('active');
    const zone = this.zone.getBoundingClientRect();
    this.base.style.left = `${e.clientX - zone.left}px`;
    this.base.style.top = `${e.clientY - zone.top}px`;
    this.setKnob(0, 0);
    e.preventDefault();
  };

  private onMove = (e: PointerEvent) => {
    if (e.pointerId !== this.pointerId) return;
    let dx = e.clientX - this.origin.x;
    let dy = e.clientY - this.origin.y;
    const d = Math.hypot(dx, dy);
    if (d > this.radius) {
      dx = (dx / d) * this.radius;
      dy = (dy / d) * this.radius;
    }
    this.setKnob(dx, dy);
    // kleine Totzone, danach linear
    const m = Math.min(d, this.radius) / this.radius;
    const mag = m < 0.12 ? 0 : (m - 0.12) / 0.88;
    const len = Math.hypot(dx, dy) || 1;
    this.value = { x: (dx / len) * mag, y: (-dy / len) * mag };
    e.preventDefault();
  };

  private onUp = (e: PointerEvent) => {
    if (e.pointerId !== this.pointerId) return;
    this.pointerId = null;
    this.value = { x: 0, y: 0 };
    this.base.classList.remove('active');
    this.base.style.left = '';
    this.base.style.top = '';
    this.setKnob(0, 0);
  };

  private setKnob(x: number, y: number) {
    this.knob.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`;
  }

  getAxis(): { x: number; y: number } {
    return this.value;
  }
}

function el(tag: string, cls: string) {
  const e = document.createElement(tag) as HTMLDivElement;
  e.className = cls;
  return e;
}
