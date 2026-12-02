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
import { loadSettings, saveSettings, type Settings } from '../data/Settings';
import { formatCountdown, formatTime, PrayerSchedule, type PrayerName } from '../game/PrayerSchedule';
import { DayNight, timeSourceFromUrl } from '../scene/DayNight';
import { SkyBand } from '../scene/SkyBand';
import { SettingsPanel } from '../ui/SettingsPanel';
import { habitById } from '../data/habits';
import { AudioManager } from '../audio/AudioManager';
import { Bursts, type BurstKind } from '../scene/effects/Burst';
import { RewardDecor } from '../scene/rewards/RewardDecor';
import { REWARDS, unlockedRewards } from '../game/Rewards';
import { openRewardsPanel } from '../ui/RewardsPanel';
import { hashPin, PinPad } from '../ui/PinLock';
import type { CheckResult } from '../game/HabitTracker';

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
  private settings: Settings = loadSettings();
  readonly schedule = new PrayerSchedule(this.settings);
  readonly dayNight = new DayNight(this.schedule);
  private skyBand: SkyBand;
  private settingsPanel: SettingsPanel;
  readonly audio = new AudioManager();
  private bursts: Bursts;
  private rewardDecor: RewardDecor;
  private unlocked = new Set<string>();
  private pinPad = new PinPad(document.body);
  private hiddenAt = 0;

  constructor(canvas: HTMLCanvasElement, uiRoot: HTMLElement) {
    this.world = new World(this.quality);
    this.village = new Village(this.world.scene);
    this.renderer = new Renderer(canvas, this.world.scene, this.rig.camera, this.quality);

    this.character = new PrimitiveBoy();
    this.world.scene.add(this.character.object, this.marker.object);
    this.player = new PlayerController(this.character, { radius: this.village.radius }, this.village.colliders);
    this.player.position.copy(this.village.spawn);
    this.bursts = new Bursts(this.world.scene);
    this.rewardDecor = new RewardDecor(this.world.scene, this.village.colliders, {
      setGoldDome: (on) => this.village.mosque.setGoldDome(on),
    });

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

    // --- Gebetszeiten & Tag-Nacht ---
    const timeSource = timeSourceFromUrl();
    if (timeSource) this.dayNight.now = timeSource;
    this.skyBand = new SkyBand(uiRoot.parentElement!, uiRoot);
    this.settingsPanel = new SettingsPanel(this.panel, () => this.settings, (s) => this.applySettings(s), this.schedule, (t) => this.hud.toast(t), {
      setPin: () => this.setPin(),
      removePin: () => this.removePin(),
      exportData: () => this.exportData(),
      importData: (f) => this.importData(f),
      resetData: () => this.resetData(),
    });
    this.dialogs.onChecked = (r) => this.celebrate(r);
    this.dialogs.openRewards = () => this.openRewards();

    // --- Audio ---
    this.audio.musicOn = this.settings.music;
    this.audio.soundOn = this.settings.sound;
    this.audio.muted = localStorage.getItem('habit-dorf:muted') === '1';
    this.hud.setMuted(this.audio.muted);
    this.hud.muteButton.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.hud.muteButton.addEventListener('click', () => {
      this.audio.setMuted(!this.audio.muted);
      this.hud.setMuted(this.audio.muted);
      try {
        localStorage.setItem('habit-dorf:muted', this.audio.muted ? '1' : '0');
      } catch {
        /* egal */
      }
    });

    // --- PIN-Sperre ---
    if (this.settings.pinHash) void this.lock();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.hiddenAt = Date.now();
      else if (this.settings.pinHash && Date.now() - this.hiddenAt > 60_000) void this.lock();
    });
    this.hud.settingsButton.addEventListener('click', () => this.settingsPanel.open());
    this.hud.settingsButton.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.dialogs.prayerGate = (id) => {
      if (!this.settings.prayerTimeGate) return null;
      const now = new Date();
      const start = this.schedule.startOf(id as PrayerName, now);
      return start > now ? start : null;
    };
    this.updateNextPrayer();
    if (!this.settings.onboarded) window.setTimeout(() => this.settingsPanel.openWelcome(), 900);

    // Tagesreset um Mitternacht (lokale Zeit): regelmäßig und beim Zurückkehren in die App prüfen
    window.setInterval(() => {
      this.tracker.tickDay();
      this.updateNextPrayer();
    }, 15_000);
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
    this.updateRewards(visuals.records, instant);
    if (instant) {
      this.strength = visuals.strength;
      this.character.setStrength?.(this.strength);
    }
    this.updatePrompt();
  }

  private updatePrompt(): void {
    const t = this.interactions.current;
    if (!t) return this.hud.setPrompt(null);
    let suffix = '';
    if (this.tracker.isDone(t.id)) suffix = ' ✓';
    else if (habitById(t.id).kind === 'prayer') suffix = ` · ${formatTime(this.schedule.startOf(t.id as PrayerName, new Date()))}`;
    this.hud.setPrompt(`${t.label}${suffix}`);
  }

  // ------------------------------------------------------------ Belohnungen & Effekte

  private updateRewards(records: Parameters<typeof unlockedRewards>[0], instant: boolean): void {
    this.unlocked = unlockedRewards(records);
    this.rewardDecor.setUnlocked(this.unlocked);
    this.character.setOutfit?.({ headband: this.unlocked.has('headband'), vest: this.unlocked.has('vest'), cape: this.unlocked.has('cape') });
    let delay = instant ? 1500 : 2600;
    for (const r of REWARDS) {
      if (this.unlocked.has(r.id) && this.tracker.markRewardSeen(r.id)) {
        window.setTimeout(() => {
          this.hud.showBanner(`${r.icon} ${r.name}`);
          this.hud.toast(`Neue Belohnung: ${r.description}`, 3200);
          this.audio.play('reward');
        }, delay);
        delay += 2600;
      }
    }
  }

  private openRewards(): void {
    openRewardsPanel(this.panel, computeVisuals(this.tracker).records, this.unlocked, () => this.dialogs.openToday());
  }

  /** Partikel + Klang beim Abhaken. */
  private celebrate(r: CheckResult): void {
    const target = this.interactions.current;
    const pos = (target?.position ?? this.player.position).clone();
    const kind: BurstKind = r.habit.kind === 'abstinence' ? 'petals' : r.habit.id === 'gym' ? 'sparks' : 'light';
    pos.y = r.habit.kind === 'prayer' ? 1.9 : 0.8;
    this.bursts.spawn(pos, kind);
    this.audio.play('chime');
    if (r.allPrayersBonus) {
      window.setTimeout(() => {
        this.bursts.spawn(new THREE.Vector3(0, 6, -6), 'gold', 90);
        this.audio.play('celebrate');
      }, 350);
    }
    if (r.levelAfter > r.levelBefore) window.setTimeout(() => this.audio.play('levelup'), r.allPrayersBonus ? 2300 : 300);
  }

  // ------------------------------------------------------------ PIN & Daten

  private async lock(): Promise<void> {
    if (this.pinPad.isOpen || !this.settings.pinHash) return;
    let msg = 'PIN eingeben';
    for (;;) {
      const pin = await this.pinPad.prompt(msg, false);
      if (pin && (await hashPin(pin)) === this.settings.pinHash) break;
      msg = 'Falsche PIN';
      this.pinPad.shake(msg);
    }
    this.pinPad.close();
  }

  private async setPin(): Promise<void> {
    if (this.settings.pinHash && !(await this.verifyPin())) return;
    const a = await this.pinPad.prompt('Neue PIN (4–8 Ziffern)', true);
    if (!a) return;
    const b = await this.pinPad.prompt('PIN wiederholen', true);
    this.pinPad.close();
    if (b === null) return;
    if (a !== b) {
      this.hud.toast('Die PINs stimmen nicht überein');
      return;
    }
    this.applySettings({ ...this.settings, pinHash: await hashPin(a) });
    this.hud.toast('PIN gespeichert 🔒');
  }

  private async removePin(): Promise<void> {
    if (!(await this.verifyPin())) return;
    this.applySettings({ ...this.settings, pinHash: null });
    this.hud.toast('PIN entfernt');
  }

  private async verifyPin(): Promise<boolean> {
    const pin = await this.pinPad.prompt('Aktuelle PIN', true);
    this.pinPad.close();
    if (pin === null) return false;
    const ok = (await hashPin(pin)) === this.settings.pinHash;
    if (!ok) this.hud.toast('Falsche PIN');
    return ok;
  }

  private exportData(): void {
    const blob = new Blob([this.store.exportJson(this.tracker.snapshot())], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `dorf-sicherung-${dayKey(new Date())}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    this.hud.toast('Sicherung gespeichert 💾');
  }

  private async importData(file: File): Promise<void> {
    try {
      const data = this.store.parseImport(await file.text(), dayKey(new Date()));
      this.store.save(data);
      this.hud.toast('Sicherung geladen – Dorf wird neu geladen …');
      window.setTimeout(() => location.reload(), 900);
    } catch {
      this.hud.toast('Diese Datei ist keine gültige Sicherung');
    }
  }

  private resetData(): void {
    this.store.clear();
    try {
      localStorage.removeItem('habit-dorf:settings');
    } catch {
      /* egal */
    }
    location.reload();
  }

  private applySettings(s: Settings): void {
    this.audio.setMusic(s.music);
    this.audio.setSound(s.sound);
    this.settings = s;
    saveSettings(s);
    this.schedule.update(s);
    this.dayNight.invalidate();
    this.updateNextPrayer();
    this.updatePrompt();
  }

  private updateNextPrayer(): void {
    const now = new Date();
    const n = this.schedule.next(now);
    const name = habitById(n.id).name;
    this.hud.setNextPrayer(`🕌 ${name} ${formatTime(n.at)} · in ${formatCountdown(n.at.getTime() - now.getTime())}`);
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

    const env = this.dayNight.update();
    this.world.applyEnv(env, this.dayNight.lightDir);
    this.renderer.setExposure(env.exposure);
    this.village.oasis.setNight(env.night);
    this.skyBand.draw(env, this.dayNight.sunX, time);
    this.rewardDecor.setNight(env.night);
    this.rewardDecor.update(dt, time);
    this.bursts.update(dt, time);
    const p = this.player.position;
    const water = Math.max(0, 1 - Math.hypot(p.x, p.z - 4.5) / 9, 1 - Math.hypot(p.x, p.z - 20) / 9);
    this.audio.update(env.night, water);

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
