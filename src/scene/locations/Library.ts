import * as THREE from 'three';
import { Location } from './Location';
import { Palette } from '../palette';
import { GLOW_INTENSITY, toon } from '../toon';
import { archOpening, box, cyl, finial, mesh, onionDome } from '../architecture';
import { createHalo } from '../effects/glowTexture';

/**
 * Bibliothek mit Lichtturm. Vor der Tür steht ein Rahle (Quran-Ständer) = Interaktionspunkt.
 * Das Licht oben im Turm wird mit der Serie heller (setGlow, ab Meilenstein 4).
 */
export class Library extends Location {
  private glow: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private glowLevel = 0;
  private glowTarget = 0;
  private halo: THREE.Sprite;

  constructor() {
    super('library', 'Bibliothek', -17.5, 1.5, Math.PI / 2, 6.5);
    const r = this.root;
    const beige = toon(Palette.beige);
    const sand = toon(Palette.sand);
    const gold = toon(Palette.gold);
    const turq = toon(Palette.turquoise);

    // --- Bibliotheksgebäude ---
    const bx = 1.0;
    r.add(mesh(box(4.6, 3.0, 3.6), beige, bx, 1.5, 0));
    r.add(mesh(box(4.75, 0.2, 3.75), gold, bx, 2.85, 0));
    r.add(mesh(box(4.9, 0.35, 3.9), beige, bx, 3.12, 0));
    r.add(mesh(cyl(1.15, 1.15, 0.45, 16), beige, bx, 3.5, 0));
    const dome = onionDome(1.15, Palette.turquoise);
    dome.position.set(bx, 3.72, 0);
    r.add(dome);
    const f = finial(0.9);
    f.position.set(bx, 3.72 + 1.48, 0);
    r.add(f);
    const door = archOpening(1.2, 2.1, Palette.gold);
    door.position.set(bx, 0, 1.805);
    r.add(door);
    for (const x of [bx - 1.55, bx + 1.55]) {
      const w = archOpening(0.55, 0.9, Palette.turquoise);
      w.position.set(x, 1.0, 1.805);
      r.add(w);
    }
    // Bücherstapel neben der Tür
    const bookColors = [Palette.terracotta, Palette.turquoiseDark, Palette.gold, 0xc7a6ef];
    for (let i = 0; i < 5; i++) {
      const b = mesh(box(0.5, 0.12, 0.36), toon(bookColors[i % 4]), bx + 1.9, 0.06 + i * 0.12, 2.35);
      b.rotation.y = (i % 2) * 0.3 - 0.15;
      r.add(b);
    }

    // --- Rahle (Quran-Ständer) mit offenem Buch ---
    const sx = bx;
    const sz = 3.0;
    const wood = toon(Palette.trunk);
    for (const a of [0.55, -0.55]) {
      const board = mesh(box(0.7, 1.0, 0.06), wood, sx, 0.45, sz);
      board.rotation.x = a;
      r.add(board);
    }
    for (const a of [0.35, -0.35]) {
      const page = mesh(box(0.34, 0.03, 0.5), toon(Palette.white), sx + (a > 0 ? 0.17 : -0.17), 0.93, sz);
      page.rotation.z = a;
      r.add(page);
    }
    const cover = mesh(box(0.74, 0.02, 0.54), toon(Palette.turquoiseDark), sx, 0.9, sz);
    r.add(cover);
    const cushion = mesh(new THREE.SphereGeometry(0.4, 12, 8), toon(Palette.terracotta), sx, 0.12, sz + 0.9);
    cushion.scale.set(1, 0.3, 1);
    r.add(cushion);

    // --- Lichtturm ---
    // Turm südlich der Bibliothek, damit er bei der Kamera-Blickrichtung (Norden) gut sichtbar ist
    const tx = -2.7;
    const tz = -0.6;
    r.add(mesh(cyl(1.8, 2.0, 0.6, 20), sand, tx, 0.3, tz));
    r.add(mesh(cyl(1.45, 1.6, 2.4, 20), beige, tx, 1.8, tz));
    r.add(mesh(cyl(1.52, 1.52, 0.25, 20), turq, tx, 3.0, tz));
    r.add(mesh(cyl(1.2, 1.4, 2.0, 20), beige, tx, 4.0, tz));
    r.add(mesh(cyl(1.27, 1.27, 0.22, 20), gold, tx, 5.0, tz));
    r.add(mesh(cyl(1.65, 1.35, 0.3, 20), turq, tx, 5.25, tz));
    for (const [y, a] of [[1.3, 0], [3.7, 0.6]] as const) {
      const w = archOpening(0.45, 0.9, Palette.gold, 0x2f3d6b, 0.1);
      const rr = y < 2.5 ? 1.53 : 1.3;
      w.position.set(tx + Math.sin(a) * rr, y, tz + Math.cos(a) * rr);
      w.rotation.y = a;
      r.add(w);
    }
    // Laternenraum: leuchtender Kern + Pfosten
    const ly = 6.05;
    this.glow = new THREE.Mesh(cyl(0.9, 0.9, 1.3, 14), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    this.glow.position.set(tx, ly, tz);
    this.glow.userData.dynamic = true;
    this.glow.userData.noOutline = true;
    r.add(this.glow);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      r.add(mesh(box(0.1, 1.3, 0.1), gold, tx + Math.sin(a) * 0.98, ly, tz + Math.cos(a) * 0.98));
    }
    r.add(mesh(cyl(1.3, 1.3, 0.2, 20), gold, tx, ly + 0.75, tz));
    const td = onionDome(1.1, Palette.turquoise);
    td.position.set(tx, ly + 0.85, tz);
    r.add(td);
    const tf = finial(1.0);
    tf.position.set(tx, ly + 0.85 + 1.42, tz);
    r.add(tf);

    this.halo = createHalo(0xffd27a, 4);
    this.halo.position.set(tx, ly, tz);
    r.add(this.halo);

    this.addBoxCollider(bx, 0, 4.9, 3.9);
    this.addCircleCollider(tx, tz, 2.0);
    this.addCircleCollider(sx, sz, 0.45);
    this.addInteractable('quran', 'Quran lesen', sx, sz, 1.8, 2.0);

    this.setGlow(0.15, true);
  }

  /** 0 = gedimmt, 1 = strahlend hell (mit Lichthof). Ändert sich weich, außer `instant`. */
  setGlow(level: number, instant = false): void {
    this.glowTarget = THREE.MathUtils.clamp(level, 0, 1);
    if (instant) this.glowLevel = this.glowTarget;
  }

  update(dt: number, time: number): void {
    this.glowLevel = THREE.MathUtils.damp(this.glowLevel, this.glowTarget, 1.2, dt);
    const l = this.glowLevel;
    // unter ~0.3 nur warmes Glimmen, darüber echtes Leuchten mit Bloom
    const base = THREE.MathUtils.lerp(0.7, GLOW_INTENSITY * 1.4, l * l);
    this.glow.material.color.setRGB(1, 0.82, 0.48).multiplyScalar(base * (1 + Math.sin(time * 3) * 0.04));
    const haloOn = THREE.MathUtils.smoothstep(l, 0.3, 1);
    this.halo.material.opacity = haloOn * (0.55 + Math.sin(time * 1.7) * 0.08);
    this.halo.scale.setScalar(3 + haloOn * 5);
  }
}
