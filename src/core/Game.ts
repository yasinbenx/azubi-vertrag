import * as THREE from 'three';
import { detectQuality } from './device';
import { Renderer } from '../scene/Renderer';
import { World } from '../scene/World';
import { Village } from '../scene/Village';
import { CameraRig } from '../scene/CameraRig';
import { InteractionMarker } from '../scene/InteractionMarker';
import { PrimitiveBoy } from '../scene/characters/PrimitiveBoy';
import type { CharacterModel } from '../scene/characters/CharacterModel';
import { Input } from '../input/Input';
import { PlayerController } from '../game/PlayerController';
import { InteractionSystem, type Interactable } from '../game/InteractionSystem';
import { Hud } from '../ui/Hud';

/** Verdrahtet Szene, Eingabe, Spiellogik und UI und betreibt die Render-Schleife. */
export class Game {
  private timer = new THREE.Timer();
  private quality = detectQuality();
  private world: World;
  readonly village: Village;
  private rig = new CameraRig();
  private renderer: Renderer;
  private character: CharacterModel;
  readonly player: PlayerController;
  private input: Input;
  private hud: Hud;
  private interactions: InteractionSystem;
  private marker = new InteractionMarker();

  constructor(canvas: HTMLCanvasElement, uiRoot: HTMLElement) {
    this.world = new World(this.quality);
    this.village = new Village(this.world.scene);
    this.renderer = new Renderer(canvas, this.world.scene, this.rig.camera, this.quality);

    this.character = new PrimitiveBoy();
    this.world.scene.add(this.character.object, this.marker.object);
    this.player = new PlayerController(this.character, { radius: this.village.radius }, this.village.colliders);
    this.player.position.copy(this.village.spawn);

    this.interactions = new InteractionSystem(this.village.interactables, this.village.areas);

    this.input = new Input(uiRoot);
    this.hud = new Hud(uiRoot);
    this.hud.setLevel(1, 0.15);
    this.hud.interactButton.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.input.fireInteract();
    });
    this.input.onInteract(() => this.interact());

    this.rig.snap(this.player.position);
    window.addEventListener('resize', this.onResize);
    window.visualViewport?.addEventListener('resize', this.onResize);
    this.timer.connect(document); // pausiert sauber bei Tab-Wechsel
  }

  private interact(): void {
    const target = this.interactions.current;
    if (!target) {
      this.hud.toast('Lauf zu einem leuchtenden ✦, um etwas abzuhaken');
      return;
    }
    this.onHabitInteract(target);
  }

  /** Platzhalter – in Meilenstein 3 wird hier abgehakt, gespeichert und belohnt. */
  private onHabitInteract(target: Interactable): void {
    this.hud.toast(`${target.label} – Abhaken kommt in Meilenstein 3 ✨`);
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
    const time = this.timer.getElapsed();

    this.player.update(dt, this.input.getMove(), this.rig.yaw);
    const { targetChanged, enteredArea } = this.interactions.update(this.player.position);
    if (targetChanged) {
      const t = this.interactions.current;
      this.marker.setTarget(t?.position ?? null, t?.markerHeight);
      this.hud.setPrompt(t?.label ?? null);
    }
    if (enteredArea) this.hud.showArea(enteredArea.name);

    this.village.update(dt, time);
    this.marker.update(dt, time);
    this.rig.update(dt, this.player.position, this.player.velocity);
    this.world.follow(this.player.position);
    this.renderer.render();
  };
}
