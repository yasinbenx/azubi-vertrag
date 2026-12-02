import * as THREE from 'three';
import { detectQuality } from './device';
import { Renderer } from '../scene/Renderer';
import { World } from '../scene/World';
import { CameraRig } from '../scene/CameraRig';
import { PrimitiveBoy } from '../scene/characters/PrimitiveBoy';
import type { CharacterModel } from '../scene/characters/CharacterModel';
import { Input } from '../input/Input';
import { PlayerController } from '../game/PlayerController';
import { Hud } from '../ui/Hud';

/** Verdrahtet Szene, Eingabe, Spiellogik und UI und betreibt die Render-Schleife. */
export class Game {
  private timer = new THREE.Timer();
  private quality = detectQuality();
  private world: World;
  private rig = new CameraRig();
  private renderer: Renderer;
  private character: CharacterModel;
  private player: PlayerController;
  private input: Input;
  private hud: Hud;

  constructor(canvas: HTMLCanvasElement, uiRoot: HTMLElement) {
    this.world = new World(this.quality);
    this.renderer = new Renderer(canvas, this.world.scene, this.rig.camera, this.quality);

    this.character = new PrimitiveBoy();
    this.world.scene.add(this.character.object);
    this.player = new PlayerController(this.character, { radius: this.world.radius });
    this.player.position.set(0, 0, 4);

    this.input = new Input(uiRoot);
    this.hud = new Hud(uiRoot);
    this.hud.setLevel(1, 0.15);
    this.hud.interactButton.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.input.fireInteract();
    });
    this.input.onInteract(() => this.hud.toast('Hier ist noch nichts – die Orte kommen in Meilenstein 2 ✨'));

    this.rig.snap(this.player.position);
    window.addEventListener('resize', this.onResize);
    window.visualViewport?.addEventListener('resize', this.onResize);
    this.timer.connect(document); // pausiert sauber bei Tab-Wechsel
  }

  private onResize = () => {
    this.rig.resize();
    this.renderer.resize();
  };

  start(): void {
    this.renderer.renderer.setAnimationLoop(this.tick);
  }

  private tick = () => {
    this.timer.update();
    const dt = Math.min(this.timer.getDelta(), 1 / 20); // große Sprünge (Tab-Wechsel) abfangen
    this.player.update(dt, this.input.getMove(), this.rig.yaw);
    this.rig.update(dt, this.player.position);
    this.world.follow(this.player.position);
    this.renderer.render();
  };
}
