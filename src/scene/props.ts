import * as THREE from 'three';
import { Palette } from './palette';
import { addOutline, GLOW_INTENSITY, setShadows, toon } from './toon';

/** Wiederverwendbare Deko-Bausteine aus Grundformen. Später gegen GLB austauschbar. */

export function createPalm(height = 3.2, seed = Math.random()): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = toon(Palette.trunk);
  const segs = 6;
  const lean = (seed - 0.5) * 0.5;
  let y = 0;
  let x = 0;
  for (let i = 0; i < segs; i++) {
    const r = 0.17 - i * 0.012;
    const h = height / segs;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r, h * 1.05, 7), trunkMat);
    x += lean * 0.12 * i;
    seg.position.set(x, y + h / 2, 0);
    seg.rotation.z = -lean * 0.15;
    g.add(seg);
    y += h;
  }
  const crown = new THREE.Group();
  crown.position.set(x, y, 0);
  const leafMat = toon(Palette.leaf);
  const leafGeo = new THREE.ConeGeometry(0.28, 1.6, 4, 1);
  leafGeo.translate(0, 0.8, 0);
  leafGeo.scale(1, 1, 0.25);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.rotation.order = 'YXZ';
    leaf.rotation.y = (i / n) * Math.PI * 2 + seed;
    leaf.rotation.x = 1.3 + (i % 2) * 0.3;
    crown.add(leaf);
  }
  const coco = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), toon(0x8a6040));
  for (let i = 0; i < 3; i++) {
    const c = coco.clone();
    c.position.set(Math.cos(i * 2.1) * 0.15, -0.12, Math.sin(i * 2.1) * 0.15);
    crown.add(c);
  }
  g.add(crown);
  g.userData.crown = crown;
  setShadows(g, true, false);
  addOutline(g, 0.03);
  return g;
}

/** Laterne mit Glühkörper. `setLanternLit` schaltet das Leuchten (für Gebete in Meilenstein 4). */
export function createLantern(): THREE.Group {
  const g = new THREE.Group();
  const metal = toon(Palette.goldDeep);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.6, 6), toon(Palette.nightBlueLight));
  pole.position.y = 0.8;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.15, 8), toon(Palette.beige));
  base.position.y = 0.075;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.08, 6), metal);
  cap.position.y = 1.62;
  const frame = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.46, 0.035), metal);
    post.position.set(Math.cos(a) * 0.2, 1.87, Math.sin(a) * 0.2);
    post.userData.noOutline = true;
    frame.add(post);
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.3, 6), metal);
  roof.position.y = 2.24;
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), metal);
  finial.position.y = 2.42;
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x6b5a48 });
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.17, 0.44, 6), glowMat);
  glow.position.y = 1.85;
  glow.userData.noOutline = true;
  glow.userData.dynamic = true; // bleibt beim Zusammenfassen separat (Leuchten umschaltbar)
  g.add(pole, base, cap, frame, roof, finial, glow);
  g.userData.glow = glow;
  setShadows(g, true, false);
  addOutline(g, 0.025);
  return g;
}

const LANTERN_OFF = new THREE.Color(0x6b5a48);
const LANTERN_DUSTY = new THREE.Color(0x3d3f4e);
const LANTERN_ON = new THREE.Color(0xffd27a);

/**
 * Schaltet eine Laterne. `brightness` > 1 lässt sie stärker glühen (Bloom),
 * `dust` (0..1) macht eine ausgeschaltete Laterne grauer – nach verpassten Tagen.
 */
export function setLanternLit(lantern: THREE.Object3D, lit: boolean, dust = 0, brightness = 1): void {
  const glow = lantern.userData.glow as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  if (lit) glow.material.color.copy(LANTERN_ON).multiplyScalar(GLOW_INTENSITY * brightness);
  else glow.material.color.copy(LANTERN_OFF).lerp(LANTERN_DUSTY, dust);
}

export function createBush(size = 0.6): THREE.Group {
  const g = new THREE.Group();
  const mat = toon(Palette.grassDark);
  const geo = new THREE.IcosahedronGeometry(size, 1);
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(geo, mat);
    const s = 0.7 + i * 0.15;
    b.scale.setScalar(s);
    b.position.set((i - 1) * size * 0.7, size * s * 0.7, (i % 2) * size * 0.3);
    g.add(b);
  }
  setShadows(g, true, false);
  addOutline(g, 0.03);
  return g;
}

export function createRock(size = 0.5): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.DodecahedronGeometry(size, 0), toon(0xcdbfa8));
  m.scale.y = 0.6;
  m.position.y = size * 0.25;
  m.rotation.y = Math.random() * Math.PI;
  setShadows(m, true, true);
  addOutline(m, 0.03);
  return m;
}
