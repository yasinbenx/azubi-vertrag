import * as THREE from 'three';
import { Palette } from './palette';
import { toon } from './toon';

/** Bausteine für islamisch inspirierte Architektur (Bögen, Kuppeln, Sterne, Häuser). */

export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
export const cyl = (rt: number, rb: number, h: number, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);

/** Spitzbogen-Umriss (leicht zugespitzt wie in der islamischen Architektur), Basis bei y = 0. */
export function archShape(w: number, h: number, pointed = 0.18): THREE.Shape {
  const r = w / 2;
  const springY = h - r * (1 + pointed);
  const s = new THREE.Shape();
  s.moveTo(-r, 0);
  s.lineTo(-r, springY);
  s.quadraticCurveTo(-r, h - r * pointed * 0.2, 0, h);
  s.quadraticCurveTo(r, h - r * pointed * 0.2, r, springY);
  s.lineTo(r, 0);
  s.lineTo(-r, 0);
  return s;
}

/** Farbe des Inneren von Bögen/Fenstern. Dieses Material leuchtet nachts (siehe World.applyEnv). */
export const WINDOW_COLOR = 0x2f3d6b;
export const windowMaterial = () => toon(WINDOW_COLOR);

/** Bogenöffnung (dunkles Innere + farbiger Rahmen), flach, zeigt nach +Z. */
export function archOpening(
  w: number,
  h: number,
  frameColor: number = Palette.turquoise,
  innerColor = WINDOW_COLOR,
  frame = 0.18,
): THREE.Group {
  const g = new THREE.Group();
  const f = new THREE.Mesh(new THREE.ShapeGeometry(archShape(w + frame * 2, h + frame), 6), toon(frameColor));
  const i = new THREE.Mesh(new THREE.ShapeGeometry(archShape(w, h), 6), toon(innerColor));
  i.position.z = 0.012;
  for (const m of [f, i]) {
    m.userData.noOutline = true;
    m.receiveShadow = true;
  }
  g.add(f, i);
  return g;
}

/** N-zackiger Stern als flache Geometrie (XY-Ebene). */
export function starGeometry(points: number, outer: number, inner: number): THREE.ShapeGeometry {
  const s = new THREE.Shape();
  for (let i = 0; i <= points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  return new THREE.ShapeGeometry(s);
}

/** Zwiebelkuppel per Lathe; Basis bei y = 0, Radius r, Höhe ≈ 1.3 r. */
export function onionDome(r: number, color: number = Palette.turquoise): THREE.Mesh {
  const pts: THREE.Vector2[] = [];
  const n = 14;
  const h = r * 1.3;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const bulge = 1 + 0.16 * Math.sin(Math.min(t * 1.7, 1) * Math.PI);
    pts.push(new THREE.Vector2(Math.max(0.001, r * Math.pow(1 - t, 0.62) * bulge), t * h));
  }
  return mesh(new THREE.LatheGeometry(pts, 20), toon(color));
}

/** Goldene Kuppelspitze mit Halbmond. */
export function finial(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const gold = toon(Palette.gold);
  g.add(mesh(cyl(0.04, 0.06, 0.5), gold, 0, 0.25, 0));
  g.add(mesh(new THREE.SphereGeometry(0.11, 10, 8), gold, 0, 0.32, 0));
  g.add(mesh(new THREE.SphereGeometry(0.08, 10, 8), gold, 0, 0.5, 0));
  const moon = mesh(new THREE.TorusGeometry(0.14, 0.035, 6, 16, Math.PI * 1.3), gold, 0, 0.74, 0);
  moon.rotation.z = -Math.PI * 0.15 + Math.PI / 2;
  g.add(moon);
  g.scale.setScalar(scale);
  return g;
}

/** Kleines Dorfhaus mit Bogentür, Fenster, Markise und optionaler Kuppel. Front zeigt nach +Z. */
export function createHouse(w: number, d: number, h: number, wall: number, dome: boolean, awning: number): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(box(w, h, d), toon(wall), 0, h / 2, 0));
  g.add(mesh(box(w + 0.25, 0.3, d + 0.25), toon(Palette.beige), 0, h + 0.15, 0));
  const door = archOpening(0.9, 1.6, Palette.turquoise);
  door.position.set(-w * 0.18, 0, d / 2 + 0.01);
  g.add(door);
  const win = archOpening(0.55, 0.75, Palette.gold);
  win.position.set(w * 0.25, h * 0.45, d / 2 + 0.01);
  g.add(win);
  const aw = mesh(box(1.4, 0.08, 0.7), toon(awning), w * 0.25, h * 0.45 + 1.05, d / 2 + 0.3);
  aw.rotation.x = 0.35;
  g.add(aw);
  if (dome) {
    g.add(mesh(cyl(Math.min(w, d) * 0.3, Math.min(w, d) * 0.3, 0.3), toon(Palette.beige), 0, h + 0.45, 0));
    const dm = onionDome(Math.min(w, d) * 0.3, Palette.turquoise);
    dm.position.set(0, h + 0.6, 0);
    g.add(dm);
  } else {
    // kleine Zinnen auf dem Flachdach
    for (const x of [-w / 2 + 0.2, w / 2 - 0.2]) g.add(mesh(new THREE.ConeGeometry(0.18, 0.4, 4), toon(Palette.beige), x, h + 0.5, d / 2 - 0.05));
  }
  return g;
}
