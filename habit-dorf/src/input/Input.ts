import { Keyboard } from './Keyboard';
import { Joystick } from '../ui/Joystick';

/** Vereint Tastatur und Touch-Joystick zu einer Bewegungsachse + Interaktions-Event. */
export class Input {
  private keyboard = new Keyboard();
  private joystick: Joystick;
  private interactHandlers: Array<() => void> = [];

  constructor(uiRoot: HTMLElement) {
    this.joystick = new Joystick(uiRoot);
    this.keyboard.onInteract = () => this.fireInteract();
  }

  fireInteract(): void {
    for (const h of this.interactHandlers) h();
  }

  onInteract(handler: () => void): void {
    this.interactHandlers.push(handler);
  }

  /** Länge 0..1; y = Richtung "Bildschirm oben". */
  getMove(): { x: number; y: number } {
    const j = this.joystick.getAxis();
    if (j.x !== 0 || j.y !== 0) return j;
    return this.keyboard.getAxis();
  }
}
