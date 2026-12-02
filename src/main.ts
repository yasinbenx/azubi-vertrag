import './style.css';
import { Game } from './core/Game';
import { markTouch } from './core/device';

markTouch();

const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
const ui = document.querySelector<HTMLElement>('#ui')!;

const game = new Game(canvas, ui);
game.start();

// Für Debugging in der Konsole
(window as unknown as { game: Game }).game = game;
