import './style.css';
import { Game } from './core/Game';
import { markTouch } from './core/device';

markTouch();

const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
const ui = document.querySelector<HTMLElement>('#ui')!;

const game = new Game(canvas, ui);
game.start();

// Ladebildschirm nach den ersten Frames ausblenden
requestAnimationFrame(() =>
  requestAnimationFrame(() => {
    const l = document.getElementById('loading');
    l?.classList.add('done');
    window.setTimeout(() => l?.remove(), 800);
  }),
);

// PWA: Service Worker nur im Produktions-Build registrieren
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* offline-Funktion optional */
    });
  });
}

// Für Debugging in der Konsole
(window as unknown as { game: Game }).game = game;
