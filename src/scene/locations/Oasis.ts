import * as THREE from 'three';
import { Location } from './Location';
import { Palette } from '../palette';
import { addOutline, toon } from '../toon';
import { box, cyl, mesh } from '../architecture';
import { createPalm, createRock } from '../props';
import { mulberry32 } from '../../core/random';
import { Motes } from '../effects/Motes';

/**
 * Oase: Teich, Palmen, Blumenbeete und ein Torbogen.
 * Die Blumen blühen mit jedem Tag mehr auf (setBloom, ab Meilenstein 4).
 */
export class Oasis extends Location {
  private flowers: THREE.Group[] = [];
  private lilies: THREE.Mesh[] = [];
  private bloom = 0;
  private bloomTarget = 0;
  private wilt = 0;
  private wiltTarget = 0;
  /** Glühwürmchen in der Nacht. */
  private fireflies = new Motes(new THREE.Vector3(0, 0.2, 0), 6, 2.2, 36, 0xd9ff7a, 0.18, 0.6);

  constructor() {
    super('oasis', 'Oase', 0, 19.5, Math.PI, 7);
    const r = this.root;
    const rand = mulberry32(42);

    // Teich
    const pz = -0.5;
    const sandRing = mesh(cyl(3.7, 3.7, 0.04, 28), toon(Palette.sand), 0, 0.02, pz);
    sandRing.userData.noOutline = true;
    r.add(sandRing);
    const water = mesh(cyl(3.05, 3.05, 0.06, 28), toon(Palette.water, { emissive: 0x2a6f80, emissiveIntensity: 0.25 }), 0, 0.05, pz);
    water.userData.noOutline = true;
    r.add(water);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + rand() * 0.2;
      const rock = createRock(0.28 + rand() * 0.18);
      rock.position.set(Math.cos(a) * 3.25, rock.position.y, pz + Math.sin(a) * 3.25);
      r.add(rock);
    }
    const lilyMat = toon(Palette.leaf);
    for (let i = 0; i < 5; i++) {
      const a = rand() * Math.PI * 2;
      const d = 0.8 + rand() * 1.6;
      const lily = mesh(new THREE.CircleGeometry(0.3 + rand() * 0.15, 10, 0.3, Math.PI * 2 - 0.6), lilyMat, Math.cos(a) * d, 0.1, pz + Math.sin(a) * d);
      lily.rotation.x = -Math.PI / 2;
      lily.userData.noOutline = true;
      lily.userData.dynamic = true;
      this.lilies.push(lily);
      r.add(lily);
    }
    this.addCircleCollider(0, pz, 3.35);

    // Palmen
    for (const [x, z, h] of [[-4.6, -2.6, 3.6], [4.4, -3.0, 3.2], [-2.6, -4.8, 2.9], [3.0, -5.2, 3.8], [5.3, 1.6, 2.8]] as const) {
      const p = createPalm(h, rand());
      p.position.set(x, 0, z);
      r.add(p);
      this.addCircleCollider(x, z, 0.35);
    }

    // Blumenbeete links und rechts vom Weg
    const soil = toon(0x9b6b4a);
    const petals = [0xf6a5c0, Palette.white, Palette.gold, 0xc7a6ef, 0xf5b38a];
    for (const side of [-1, 1]) {
      const bx = side * 3.9;
      const bz = 2.6;
      const bed = mesh(cyl(1.5, 1.6, 0.18, 18), soil, bx, 0.09, bz);
      bed.scale.z = 0.7;
      r.add(bed);
      this.addCircleCollider(bx, bz, 1.3);
      for (let i = 0; i < 12; i++) {
        const a = rand() * Math.PI * 2;
        const d = Math.sqrt(rand()) * 1.2;
        this.addFlower(bx + Math.cos(a) * d, 0.18, bz + Math.sin(a) * d * 0.65, petals[Math.floor(rand() * petals.length)], rand);
      }
    }
    // Blumen rund um den Teich (zwischen den Steinen) – erscheinen erst bei stärkerer Blüte
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + 0.12;
      if (Math.abs(a - Math.PI / 2) < 0.4) continue; // Zugang zum Teich freihalten
      const d = 3.55 + rand() * 0.5;
      this.addFlower(Math.cos(a) * d, 0, pz + Math.sin(a) * d, petals[i % petals.length], rand, 0.5 + rand() * 0.5);
    }
    this.flowers.sort((a, b) => a.userData.order - b.userData.order);

    // Torbogen am Eingang
    const turq = toon(Palette.turquoise);
    const ez = 4.6;
    for (const x of [-1.3, 1.3]) {
      r.add(mesh(box(0.28, 2.6, 0.28), turq, x, 1.3, ez));
      this.addCircleCollider(x, ez, 0.25);
    }
    r.add(mesh(new THREE.TorusGeometry(1.3, 0.13, 8, 20, Math.PI), turq, 0, 2.6, ez));
    const leaf = toon(Palette.leaf);
    for (let i = 0; i < 14; i++) {
      const a = (i / 13) * Math.PI;
      const l = mesh(new THREE.IcosahedronGeometry(0.15 + rand() * 0.08, 1), leaf, Math.cos(a) * 1.3, 2.6 + Math.sin(a) * 1.3, ez + (rand() - 0.5) * 0.2);
      r.add(l);
    }

    // Bank am Teich
    const wood = toon(Palette.trunk);
    r.add(mesh(box(1.6, 0.12, 0.5), wood, -4.2, 0.5, -0.4));
    for (const x of [-4.85, -3.55]) r.add(mesh(box(0.12, 0.5, 0.45), wood, x, 0.25, -0.4));
    this.addBoxCollider(-4.2, -0.4, 1.7, 0.6);

    this.root.add(this.fireflies.points);
    this.addInteractable('oasis', 'Oase pflegen', 0, 3.3, 1.8, 1.6);
    this.setBloom(0.1, true);
  }

  private addFlower(x: number, y: number, z: number, color: number, rand: () => number, order = rand()): void {
    const stemMat = toon(Palette.grassDark);
    const flower = new THREE.Group();
    flower.position.set(x, y, z);
    flower.userData.dynamic = true;
    const stemH = 0.3 + rand() * 0.25;
    const stem = new THREE.Mesh(cyl(0.025, 0.03, stemH, 5), stemMat);
    stem.position.y = stemH / 2;
    stem.userData.noOutline = true;
    const head = new THREE.Group();
    head.position.y = stemH;
    const petalMat = toon(color);
    for (let k = 0; k < 5; k++) {
      const pa = (k / 5) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), petalMat);
      petal.position.set(Math.cos(pa) * 0.07, 0, Math.sin(pa) * 0.07);
      petal.scale.y = 0.5;
      head.add(petal);
    }
    const center = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), toon(Palette.goldDeep));
    center.position.y = 0.02;
    head.add(center);
    flower.add(stem, head);
    flower.userData.head = head;
    flower.userData.order = order;
    addOutline(head, 0.015);
    this.flowers.push(flower);
    this.root.add(flower);
  }

  /** 0 = karge Knospen, 1 = voll erblüht. Ändert sich weich, außer `instant`. */
  setBloom(level: number, instant = false): void {
    this.bloomTarget = THREE.MathUtils.clamp(level, 0, 1);
    if (instant) this.bloom = this.bloomTarget;
  }

  /** Nachts tanzen Glühwürmchen (mehr, je voller die Oase blüht). */
  setNight(night: number): void {
    this.fireflies.target = night > 0.55 ? 0.5 + this.bloom * 0.5 : 0;
  }

  /** 0 = frisch, 1 = Köpfe hängen (lange nicht gepflegt). */
  setWilt(level: number): void {
    this.wiltTarget = THREE.MathUtils.clamp(level, 0, 1);
  }

  update(dt: number, time: number): void {
    this.fireflies.update(dt, time);
    this.bloom = THREE.MathUtils.damp(this.bloom, this.bloomTarget, 0.8, dt);
    this.wilt = THREE.MathUtils.damp(this.wilt, this.wiltTarget, 0.8, dt);
    const n = this.flowers.length;
    this.lilies.forEach((l, i) => {
      l.rotation.z = Math.sin(time * 0.3 + i) * 0.3;
      l.visible = i < 2 + Math.round(this.bloom * (this.lilies.length - 2));
    });
    this.flowers.forEach((f, i) => {
      const t = THREE.MathUtils.clamp(this.bloom * n * 1.05 - i, 0, 1);
      f.visible = t > 0 || i < 4; // ein paar Knospen sind immer da
      const head = f.userData.head as THREE.Group;
      head.scale.setScalar(Math.max(0.35, t) * (1 - this.wilt * 0.3));
      head.rotation.x = this.wilt * 1.3; // Köpfe hängen lassen
      f.rotation.z = Math.sin(time * 1.2 + i) * 0.05 * (1 - this.wilt);
    });
  }
}
