import * as THREE from 'three';
import { Location } from './Location';
import { Palette } from '../palette';
import { addOutline, toon } from '../toon';
import { box, cyl, mesh } from '../architecture';

/** Trainingsplatz mit Klimmzugstange, Boxsack, Hantelablage und Matte. */
export class Gym extends Location {
  private bag: THREE.Group;

  constructor() {
    super('gym', 'Trainingsplatz', 18, 1.5, -Math.PI / 2, 6.5);
    const r = this.root;
    const wood = toon(Palette.trunk);
    const gold = toon(Palette.gold);
    const iron = toon(Palette.nightBlueLight);

    const pad = mesh(box(7, 0.08, 6), toon(0xe9c995), 0, 0.04, 0);
    pad.userData.noOutline = true;
    r.add(pad);

    // Zaun: hinten und an den Seiten
    const fence = (x1: number, z1: number, x2: number, z2: number) => {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const n = Math.round(len / 1.2);
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        r.add(mesh(box(0.14, 0.9, 0.14), wood, x1 + (x2 - x1) * t, 0.45, z1 + (z2 - z1) * t));
      }
      for (const y of [0.35, 0.75]) {
        const rail = mesh(box(len, 0.08, 0.08), wood, (x1 + x2) / 2, y, (z1 + z2) / 2);
        rail.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
        r.add(rail);
      }
    };
    fence(-3.5, -3, 3.5, -3);
    fence(-3.5, -3, -3.5, 1.8);
    fence(3.5, -3, 3.5, 1.8);
    this.addBoxCollider(0, -3, 7.2, 0.3);
    this.addBoxCollider(-3.5, -0.6, 0.3, 5);
    this.addBoxCollider(3.5, -0.6, 0.3, 5);

    // Matte = Interaktionspunkt
    const mat = mesh(box(2.4, 0.08, 1.4), toon(Palette.turquoise), 0, 0.1, 0.8);
    mat.userData.noOutline = true;
    r.add(mat);
    this.addInteractable('gym', 'Training', 0, 0.8, 1.8, 1.9);

    // Klimmzugstange
    for (const x of [-2.6, -0.9]) {
      r.add(mesh(cyl(0.08, 0.1, 2.5, 8), iron, x, 1.25, -2.1));
      this.addCircleCollider(x, -2.1, 0.2);
    }
    const bar = mesh(cyl(0.05, 0.05, 1.9, 8), gold, -1.75, 2.42, -2.1);
    bar.rotation.z = Math.PI / 2;
    r.add(bar);

    // Boxsack-Gestell
    r.add(mesh(cyl(0.1, 0.12, 2.9, 8), iron, 2.7, 1.45, -2.2));
    r.add(mesh(box(1.3, 0.12, 0.12), iron, 2.1, 2.85, -2.2));
    this.addCircleCollider(2.7, -2.2, 0.25);
    this.bag = new THREE.Group();
    this.bag.position.set(1.55, 2.8, -2.2);
    this.bag.userData.dynamic = true;
    const chain = mesh(cyl(0.02, 0.02, 0.5, 4), iron, 0, -0.25, 0);
    const sack = mesh(new THREE.CapsuleGeometry(0.3, 0.7, 4, 12), toon(Palette.terracotta), 0, -1.05, 0);
    const band = mesh(cyl(0.31, 0.31, 0.1, 12), gold, 0, -0.85, 0);
    band.userData.noOutline = true;
    this.bag.add(chain, sack, band);
    addOutline(this.bag, 0.03);
    r.add(this.bag);
    this.addCircleCollider(1.55, -2.2, 0.35);

    // Hantelablage
    r.add(mesh(box(0.6, 0.6, 1.8), wood, -2.75, 0.3, 0.5));
    this.addBoxCollider(-2.75, 0.5, 0.6, 1.8);
    for (let i = 0; i < 3; i++) {
      const z = -0.1 + i * 0.6;
      const handle = mesh(cyl(0.035, 0.035, 0.45, 6), iron, -2.75, 0.68, z);
      handle.rotation.x = Math.PI / 2;
      r.add(handle);
      for (const dz of [-0.2, 0.2]) {
        const w = mesh(cyl(0.12 + i * 0.02, 0.12 + i * 0.02, 0.1, 10), iron, -2.75, 0.68, z + dz);
        w.rotation.x = Math.PI / 2;
        r.add(w);
      }
    }

    // Kettlebells
    for (const [x, z, s] of [[2.5, 0.9, 1], [2.95, 1.4, 0.8]] as const) {
      const kb = mesh(new THREE.SphereGeometry(0.24 * s, 12, 10), iron, x, 0.24 * s, z);
      const h = mesh(new THREE.TorusGeometry(0.13 * s, 0.035, 6, 12, Math.PI), iron, x, 0.4 * s, z);
      r.add(kb, h);
    }
    this.addCircleCollider(2.7, 1.15, 0.5);

    // Langhantel am Boden
    const lb = mesh(cyl(0.035, 0.035, 2.0, 6), iron, 0, 0.22, -1.1);
    lb.rotation.z = Math.PI / 2;
    r.add(lb);
    for (const x of [-0.8, 0.8]) {
      const p = mesh(cyl(0.22, 0.22, 0.1, 14), toon(Palette.goldDeep), x, 0.22, -1.1);
      p.rotation.z = Math.PI / 2;
      r.add(p);
    }
  }

  update(_dt: number, time: number): void {
    this.bag.rotation.z = Math.sin(time * 1.3) * 0.05;
    this.bag.rotation.x = Math.sin(time * 0.9 + 1) * 0.03;
  }
}
