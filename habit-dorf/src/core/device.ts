/** Grobe Geräte-Einschätzung, um die Grafikqualität für Handys anzupassen. */
export const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

/** Joystick anzeigen, sobald Touch erkannt wird (auch bei Hybrid-Geräten beim ersten Tippen). */
export function markTouch(): void {
  if (isTouch) document.body.classList.add('touch');
  window.addEventListener('touchstart', () => document.body.classList.add('touch'), { once: true, passive: true });
}

export interface Quality {
  pixelRatio: number;
  shadowMapSize: number;
  msaaSamples: number;
  bloom: boolean;
  bloomResolutionScale: number;
}

export function detectQuality(): Quality {
  const dpr = window.devicePixelRatio || 1;
  if (isTouch) {
    return { pixelRatio: Math.min(dpr, 1.5), shadowMapSize: 1024, msaaSamples: 2, bloom: true, bloomResolutionScale: 0.35 };
  }
  return { pixelRatio: Math.min(dpr, 2), shadowMapSize: 2048, msaaSamples: 4, bloom: true, bloomResolutionScale: 0.5 };
}
