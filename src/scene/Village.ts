import * as THREE from 'three';
import { Palette } from './palette';
import { toon } from './toon';
import { createHouse, mesh } from './architecture';
import { createBush, createPalm, createRock } from './props';
import { bakeStatic } from './bake';
import { mulberry32 } from '../core/random';
import type { Location } from './locations/Location';
import { Mosque } from './locations/Mosque';
import { Library } from './locations/Library';
import { Gym } from './locations/Gym';
import { Oasis } from './locations/Oasis';
import { Memorial } from './locations/Memorial';
import type { WorldVisuals } from '../game/WorldProgress';
import type { Collider } from '../game/Collision';
import type { Area, Interactable } from '../game/InteractionSystem';

/**
 * Das Dorf: platziert die Orte, Wege, Häuser und Deko und fasst alles Statische zusammen.
 *
 *            Moschee (Mitte/Nord)
 *   Bibliothek ── Platz + Brunnen ── Trainingsplatz
 *                       │
 *                     Oase (Süd)
 */
export class Village {
  readonly root = new THREE.Group();
  readonly mosque = new Mosque();
  readonly library = new Library();
  readonly gym = new Gym();
  readonly oasis = new Oasis();
  readonly memorial = new Memorial();
  readonly locations: Location[] = [this.mosque, this.library, this.gym, this.oasis, this.memorial];
  readonly colliders: Collider[] = [];
  readonly interactables: Interactable[] = [];
  readonly areas: Area[] = [];
  /** Startpunkt des Spielers. */
  readonly spawn = new THREE.Vector3(0, 0, 8.5);
  /** Begehbarer Radius. */
  readonly radius = 26.5;

  constructor(scene: THREE.Scene) {
    for (const loc of this.locations) {
      this.root.add(loc.root);
      this.colliders.push(...loc.colliders);
      this.interactables.push(...loc.interactables);
      this.areas.push(loc.area);
    }
    this.buildPaths();
    this.buildHouses();
    this.scatterDecor();
    this.buildBoundary();

    scene.add(this.root);
    scene.add(bakeStatic(this.root, 0.03));
  }

  /** Überträgt den Fortschritt auf die Welt. `instant` = ohne Überblendung (beim Start). */
  applyVisuals(v: WorldVisuals, instant = false): void {
    this.mosque.setAllPrayers(v.allPrayers);
    v.prayers.forEach((p, i) => this.mosque.setPrayerState(i, p.lit, p.dust));
    this.library.setGlow(v.towerGlow, instant);
    this.oasis.setBloom(v.bloom, instant);
    this.oasis.setWilt(v.wilt);
    this.memorial.setRecords(v.records, instant);
  }

  update(dt: number, time: number): void {
    for (const loc of this.locations) loc.update(dt, time);
  }

  private buildPaths(): void {
    const mat = toon(Palette.beige);
    const path = (x1: number, z1: number, x2: number, z2: number, w = 2.4) => {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, len), mat);
      m.rotation.set(-Math.PI / 2, 0, Math.atan2(x2 - x1, z2 - z1));
      m.position.set((x1 + x2) / 2, 0.008, (z1 + z2) / 2);
      m.receiveShadow = true;
      m.userData.noOutline = true;
      this.root.add(m);
      // Trittsteine am Rand
      const n = Math.floor(len / 1.6);
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const nx = (z2 - z1) / len;
        const nz = -(x2 - x1) / len;
        for (const s of [-1, 1]) {
          const st = mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.08, 6), toon(Palette.sand), x1 + (x2 - x1) * t + nx * s * (w / 2 + 0.15), 0.04, z1 + (z2 - z1) * t + nz * s * (w / 2 + 0.15));
          st.userData.noOutline = true;
          this.root.add(st);
        }
      }
    };
    path(-9.8, 1.5, -14.8, 1.5);
    path(9.8, 1.5, 14.9, 1.5);
    path(0, 11.6, 0, 15.2);
  }

  private buildHouses(): void {
    const houses: Array<[number, number, number, number, number, number, boolean, number]> = [
      // x, z, w, d, h, Wandfarbe, Kuppel, Markise
      [-14, -12.5, 3.4, 3.2, 2.8, 0xf6e7cf, true, Palette.turquoise],
      [14.5, -13, 3.8, 3.0, 2.6, 0xf3d9c0, false, Palette.terracotta],
      [-13.5, 12.5, 3.2, 3.2, 2.6, 0xf3d9c0, false, Palette.gold],
      [13.8, 12.8, 3.6, 3.0, 3.0, 0xf6e7cf, true, Palette.terracotta],
      [-21.5, -7.5, 3.0, 2.8, 2.4, 0xf6e7cf, false, Palette.turquoise],
      [21.5, -7.5, 3.0, 2.8, 2.6, 0xf3d9c0, true, Palette.gold],
    ];
    for (const [x, z, w, d, h, wall, dome, aw] of houses) {
      const house = createHouse(w, d, h, wall, dome, aw);
      house.position.set(x, 0, z);
      house.rotation.y = Math.atan2(-x, -z); // Front zur Dorfmitte
      this.root.add(house);
      this.colliders.push({ kind: 'circle', x, z, r: Math.max(w, d) * 0.62 });
    }
  }

  private scatterDecor(): void {
    const rand = mulberry32(7);
    // Freiflächen, auf denen keine Deko stehen soll
    const keepOut: Array<[number, number, number]> = [
      [0, -7, 11.5], [0, 1.5, 11], [-12.8, -5.6, 4], [-17.5, 1.5, 5.5], [18, 1.5, 5.5], [0, 19.5, 7],
      [-14, -12.5, 3], [14.5, -13, 3], [-13.5, 12.5, 3], [13.8, 12.8, 3], [-21.5, -7.5, 3], [21.5, -7.5, 3],
    ];
    const free = (x: number, z: number, pad: number) => keepOut.every(([kx, kz, kr]) => Math.hypot(x - kx, z - kz) > kr + pad);

    // Palmen am Platzrand
    for (const [x, z] of [[-7.5, 8], [7.5, 8], [-10.5, -2], [11.5, -3.5], [-10, 5.5], [10, 5.5]] as const) {
      const p = createPalm(3 + rand() * 0.8, rand());
      p.position.set(x, 0, z);
      this.root.add(p);
      this.colliders.push({ kind: 'circle', x, z, r: 0.35 });
    }

    let placed = 0;
    for (let tries = 0; placed < 34 && tries < 400; tries++) {
      const a = rand() * Math.PI * 2;
      const rr = 8 + rand() * 18;
      const x = Math.cos(a) * rr;
      const z = Math.sin(a) * rr;
      if (!free(x, z, 0.8)) continue;
      const kind = rand();
      let obj: THREE.Object3D;
      if (kind < 0.5) obj = createBush(0.4 + rand() * 0.4);
      else if (kind < 0.75) obj = createRock(0.3 + rand() * 0.4);
      else {
        obj = createPalm(2.6 + rand() * 1.2, rand());
        this.colliders.push({ kind: 'circle', x, z, r: 0.35 });
      }
      obj.position.x = x;
      obj.position.z = z;
      this.root.add(obj);
      placed++;
    }

    // Kleine Blumentupfer auf der Wiese
    const colors = [0xf6a5c0, Palette.white, Palette.gold, 0xc7a6ef];
    for (let i = 0; i < 60; i++) {
      const a = rand() * Math.PI * 2;
      const rr = 9 + rand() * 17;
      const x = Math.cos(a) * rr;
      const z = Math.sin(a) * rr;
      if (!free(x, z, 0.2)) continue;
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 4), toon(colors[i % colors.length]));
      f.position.set(x, 0.06, z);
      f.userData.noOutline = true;
      this.root.add(f);
    }
  }

  /** Hecke als Dorfrand. */
  private buildBoundary(): void {
    const n = 64;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const b = createBush(0.75 + (i % 3) * 0.12);
      b.position.set(Math.cos(a) * 28.2, 0, Math.sin(a) * 28.2);
      b.rotation.y = -a;
      this.root.add(b);
    }
  }
}
