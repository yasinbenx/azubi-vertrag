import type { Env } from './DayNight';

/**
 * Himmelsstreifen am oberen Bildrand. Die Kamera schaut schräg nach unten, daher ist der echte
 * Himmel nie im Bild – dieser weiche Verlauf (mit Sternen, Mond, Sonnenglühen) trägt die Tageszeit.
 */
export class SkyBand {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private stars: Array<{ x: number; y: number; r: number; p: number }> = [];
  private lastDraw = 0;

  constructor(parent: HTMLElement, before: Element) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'sky-band';
    parent.insertBefore(this.canvas, before);
    this.ctx = this.canvas.getContext('2d')!;
    for (let i = 0; i < 90; i++) {
      this.stars.push({ x: Math.random(), y: Math.pow(Math.random(), 1.6) * 0.75, r: 0.5 + Math.random() * 1.2, p: Math.random() * 6.28 });
    }
  }

  draw(env: Env, sunX: number | null, time: number): void {
    // ~15 fps reicht für Funkeln und Farbwechsel
    if (time - this.lastDraw < 0.066) return;
    this.lastDraw = time;
    const c = this.canvas;
    const w = Math.round(c.clientWidth / 2);
    const h = Math.round(c.clientHeight / 2);
    if (w === 0 || h === 0) return;
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    // Tagsüber dezent, nachts/in der Dämmerung voll
    c.style.opacity = String(0.45 + 0.55 * Math.min(1, env.night * 1.6));
    const g = this.ctx;
    g.clearRect(0, 0, w, h);
    const top = `#${env.skyTop.getHexString()}`;
    const hor = `#${env.skyHorizon.getHexString()}`;
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, top);
    grad.addColorStop(0.55, hor);
    grad.addColorStop(1, hexA(env.skyHorizon.getHexString(), 0));
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);

    // Sonnenglühen nahe dem Horizont (Morgen/Abend)
    if (sunX !== null && env.night < 0.7) {
      const x = (0.5 + sunX * 0.45) * w;
      const glow = g.createRadialGradient(x, h * 0.55, 0, x, h * 0.55, h * 1.1);
      glow.addColorStop(0, `rgba(255, 220, 150, ${0.55 * (1 - env.night)})`);
      glow.addColorStop(1, 'rgba(255, 220, 150, 0)');
      g.fillStyle = glow;
      g.fillRect(0, 0, w, h);
    }

    // Sterne und Mondsichel
    if (env.night > 0.25) {
      const a = Math.min(1, (env.night - 0.25) / 0.6);
      for (const s of this.stars) {
        const tw = 0.55 + 0.45 * Math.sin(time * 2 + s.p);
        g.fillStyle = `rgba(255, 250, 230, ${a * tw})`;
        g.beginPath();
        g.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
        g.fill();
      }
      const mx = w * 0.82;
      const my = h * 0.28;
      const mr = Math.max(7, h * 0.12);
      g.save();
      g.globalAlpha = a;
      g.shadowColor = 'rgba(255, 240, 200, 0.9)';
      g.shadowBlur = 14;
      g.fillStyle = '#fff3cf';
      g.beginPath();
      g.arc(mx, my, mr, 0, Math.PI * 2);
      g.fill();
      g.globalCompositeOperation = 'destination-out';
      g.shadowBlur = 0;
      g.beginPath();
      g.arc(mx + mr * 0.45, my - mr * 0.2, mr * 0.9, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }
}

function hexA(hex: string, a: number): string {
  const n = parseInt(hex, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
