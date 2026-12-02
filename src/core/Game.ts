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
import { InteractionSystem } from '../game/InteractionSystem';
import { Hud } from '../ui/Hud';
import { Panel } from '../ui/Panel';
import { TodayBar } from '../ui/TodayBar';
import { HabitDialogs } from '../ui/HabitDialogs';
import { HabitTracker } from '../game/HabitTracker';
import { Store } from '../data/Store';
import { dayKey } from '../data/dates';
import { computeVisuals } from '../game/WorldProgress';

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
  private store = new Store();
  readonly tracker: HabitTracker;
  private panel: Panel;
  private todayBar: TodayBar;
  private dialogs: HabitDialogs;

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
    this.panel = new Panel(uiRoot);

    // --- Daten & Spiellogik ---
    this.tracker = new HabitTracker(this.store.load(dayKey(new Date())), (d) => this.store.save(d));
    this.dialogs = new HabitDialogs(this.tracker, this.panel, this.hud);
    this.todayBar = new TodayBar(this.hud.topEl, () => this.dialogs.openToday());
    this.tracker.onChange(() => this.syncFromTracker());
    this.syncFromTracker(true);

    // Tagesreset um Mitternacht (lokale Zeit): regelmäßig und beim Zurückkehren in die App prüfen
    window.setInterval(() => this.tracker.tickDay(), 15_000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) this.tracker.tickDay();
    });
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
    if (this.panel.isOpen) {
      this.panel.activatePrimary();
      return;
    }
    const target = this.interactions.current;
    if (!target) {
      this.hud.toast('Lauf zu einem leuchtenden ✦, um etwas abzuhaken');
      return;
    }
    this.dialogs.interact(target.id);
  }

  /** Überträgt den Datenstand auf HUD und Welt. */
  private strength = 0;
  private strengthTarget = 0;

  private syncFromTracker(instant = false): void {
    const lvl = this.tracker.level();
    this.hud.setLevel(lvl.level, lvl.xpInLevel / lvl.xpNeeded);
    this.todayBar.render(this.tracker);
    const visuals = computeVisuals(this.tracker);
    this.village.applyVisuals(visuals, instant);
    this.strengthTarget = visuals.strength;
    if (instant) {
      this.strength = visuals.strength;
      this.character.setStrength?.(this.strength);
    }
    this.updatePrompt();
  }

  private updatePrompt(): void {
    const t = this.interactions.current;
    this.hud.setPrompt(t ? `${t.label}${this.tracker.isDone(t.id) ? ' ✓' : ''}` : null);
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
      this.updatePrompt();
      if (!t) this.panel.close(); // weggelaufen → Karte schließen
    }
    if (enteredArea) this.hud.showBanner(enteredArea.name);

    this.village.update(dt, time);
    if (Math.abs(this.strength - this.strengthTarget) > 0.001) {
      this.strength = THREE.MathUtils.damp(this.strength, this.strengthTarget, 1, dt);
      this.character.setStrength?.(this.strength);
    }
    this.marker.update(dt, time);
    this.rig.update(dt, this.player.position, this.player.velocity);
    this.world.follow(this.player.position);
    this.renderer.render();
  };
}
