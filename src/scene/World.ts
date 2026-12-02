import * as THREE from 'three';
import { Palette } from './palette';
import { Sky } from './Sky';
import { toon } from './toon';
import { createBush, createLantern, createPalm, createRock, setLanternLit } from './props';
import type { Quality } from '../core/device';

/**
 * Statische Welt: Himmel, Licht, Boden, Deko.
 * Die Habit-Orte (Moschee, Bibliothek, …) kommen in Meilenstein 2 als eigene Module dazu.
 */
export class World {
  readonly scene = new THREE.Scene();
  readonly sky = new Sky();
  readonly sun: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  /** Begehbarer Radius. */
  readonly radius = 26;

  constructor(quality: Quality) {
    const s = this.scene;
    s.add(this.sky.mesh);
    s.fog = new THREE.Fog(0xfbe3c4, 35, 90);

    this.hemi = new THREE.HemisphereLight(0xdff3ff, 0xe9c99a, 1.05);
    s.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xfff1d6, 1.7);
    this.sun.position.set(12, 20, 8);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(quality.shadowMapSize, quality.shadowMapSize);
    const c = this.sun.shadow.camera;
    c.left = -18; c.right = 18; c.top = 18; c.bottom = -18; c.near = 1; c.far = 60;
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.03;
    s.add(this.sun, this.sun.target);

    this.buildGround();
    this.scatterDecor();
  }

  /** Sonne + Schattenkamera folgen dem Spieler, damit die Schatten-Map scharf bleibt. */
  follow(target: THREE.Vector3): void {
    this.sun.target.position.copy(target);
    this.sun.position.copy(target).add(new THREE.Vector3(12, 20, 8));
  }

  private buildGround(): void {
    const grass = new THREE.Mesh(new THREE.CircleGeometry(120, 48), toon(Palette.grass));
    grass.rotation.x = -Math.PI / 2;
    grass.receiveShadow = true;
    this.scene.add(grass);

    // Zentraler Platz aus warmem Sandstein
    const plaza = new THREE.Mesh(new THREE.CircleGeometry(7, 48), toon(Palette.sand));
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.y = 0.01;
    plaza.receiveShadow = true;
    this.scene.add(plaza);

    // Achtzackiger Stern (Rub el Hizb) als Bodenmosaik
    const star = new THREE.Group();
    for (const rot of [0, Math.PI / 4]) {
      const sq = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), toon(Palette.turquoise));
      sq.rotation.set(-Math.PI / 2, 0, rot);
      star.add(sq);
    }
    const inner = new THREE.Mesh(new THREE.CircleGeometry(1.4, 32), toon(Palette.gold));
    inner.rotation.x = -Math.PI / 2;
    inner.position.y = 0.002;
    star.add(inner);
    star.position.y = 0.02;
    star.traverse((o) => (o.receiveShadow = true));
    this.scene.add(star);

    // Wege in die vier Himmelsrichtungen (spätere Orte)
    const pathMat = toon(Palette.beige);
    for (let i = 0; i < 4; i++) {
      const path = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 18), pathMat);
      const a = (i / 4) * Math.PI * 2;
      path.rotation.set(-Math.PI / 2, 0, a);
      path.position.set(Math.sin(a) * 15, 0.008, Math.cos(a) * 15);
      path.receiveShadow = true;
      this.scene.add(path);
    }
  }

  private scatterDecor(): void {
    const rand = mulberry32(7);
    // Palmen und Laternen rund um den Platz
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const palm = createPalm(3 + rand() * 0.8, rand());
      palm.position.set(Math.cos(a) * 9, 0, Math.sin(a) * 9);
      palm.rotation.y = rand() * Math.PI * 2;
      this.scene.add(palm);
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const lantern = createLantern();
      lantern.position.set(Math.cos(a) * 6.3, 0, Math.sin(a) * 6.3);
      setLanternLit(lantern, i % 2 === 0); // Test: zwei leuchten
      this.scene.add(lantern);
    }
    // Büsche & Steine weiter draußen
    for (let i = 0; i < 26; i++) {
      const a = rand() * Math.PI * 2;
      const r = 12 + rand() * 18;
      const obj = rand() < 0.6 ? createBush(0.4 + rand() * 0.4) : createRock(0.3 + rand() * 0.4);
      obj.position.x = Math.cos(a) * r;
      obj.position.z = Math.sin(a) * r;
      this.scene.add(obj);
    }
  }
}

/** Kleiner deterministischer Zufallsgenerator, damit das Dorf immer gleich aussieht. */
export function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
