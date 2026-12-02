import * as THREE from 'three';
import { Palette } from '../palette';
import { addOutline, GLOW_INTENSITY, setShadows, toon } from '../toon';
import { cyl, mesh } from '../architecture';
import { createHalo } from '../effects/glowTexture';
import type { Collider } from '../../game/Collision';

/**
 * Sichtbare Belohnungen in der Welt. Objekte werden erst beim Freischalten gebaut
 * (spart Draw-Calls, solange sie gesperrt sind). Neue Belohnung = neuer `case` in `build`.
 */
export class RewardDecor {
  private built = new Map<string, Decor>();
  private night = 0;

  constructor(
    private scene: THREE.Scene,
    private colliders: Collider[],
    private hooks: { setGoldDome: (on: boolean) => void },
  ) {}

  setUnlocked(ids: Set<string>): void {
    for (const id of ids) {
      if (this.built.has(id)) continue;
      const d = this.build(id);
      if (d) this.built.set(id, d);
    }
  }

  setNight(n: number): void {
    this.night = n;
  }

  update(dt: number, time: number): void {
    for (const d of this.built.values()) d.update?.(dt, time, this.night);
  }

  private build(id: string): Decor | null {
    switch (id) {
      case 'cat': return this.add(new Cat());
      case 'lanterns': return this.add(new LanternString());
      case 'golddome':
        this.hooks.setGoldDome(true);
        return {};
      case 'birds': return this.add(new Birds(new THREE.Vector3(-18.1, 0, 4.2)));
      case 'carpet': return this.add(carpet(new THREE.Vector3(-14.2, 0, 0.5)));
      case 'trophy':
        this.colliders.push({ kind: 'circle', x: 15.8, z: 4.0, r: 0.6 });
        return this.add(trophy(new THREE.Vector3(15.8, 0, 4.0)));
      case 'butterflies': return this.add(new Butterflies(new THREE.Vector3(0, 0, 16.9)));
      case 'ducks': return this.add(new Ducks(new THREE.Vector3(0, 0, 20)));
      case 'pomegranate':
        this.colliders.push({ kind: 'circle', x: -0.2, z: 24.9, r: 0.6 });
        return this.add(pomegranate(new THREE.Vector3(-0.2, 0, 24.9)));
      default: return null;
    }
  }

  private add(d: Decor): Decor {
    if (d.object) this.scene.add(d.object);
    return d;
  }
}

interface Decor {
  object?: THREE.Object3D;
  update?(dt: number, time: number, night: number): void;
}

function finish(o: THREE.Object3D, outline = 0.025): THREE.Object3D {
  setShadows(o, true, false);
  addOutline(o, outline);
  return o;
}

// ---------------------------------------------------------------- Katze
class Cat implements Decor {
  readonly object = new THREE.Group();
  private target = new THREE.Vector3();
  private wait = 2;
  private tail: THREE.Group;
  private legs: THREE.Mesh[] = [];
  private phase = 0;

  constructor() {
    const fur = toon(0xf0a35e);
    const light = toon(Palette.white);
    const body = mesh(new THREE.CapsuleGeometry(0.16, 0.3, 4, 10), fur, 0, 0.28, 0);
    body.rotation.x = Math.PI / 2;
    const head = mesh(new THREE.SphereGeometry(0.17, 14, 10), fur, 0, 0.42, 0.28);
    const muzzle = mesh(new THREE.SphereGeometry(0.08, 10, 8), light, 0, 0.38, 0.42);
    muzzle.scale.set(1.2, 0.8, 0.8);
    for (const x of [-0.09, 0.09]) {
      const ear = mesh(new THREE.ConeGeometry(0.06, 0.12, 4), fur, x, 0.58, 0.27);
      ear.rotation.z = -x * 2;
      this.object.add(ear);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), new THREE.MeshBasicMaterial({ color: 0x241a2e }));
      eye.position.set(x * 0.7, 0.45, 0.43);
      eye.userData.noOutline = true;
      this.object.add(eye);
    }
    for (const [x, z] of [[-0.09, 0.15], [0.09, 0.15], [-0.09, -0.15], [0.09, -0.15]] as const) {
      const leg = mesh(cyl(0.04, 0.04, 0.2, 6), fur, x, 0.1, z);
      this.legs.push(leg);
      this.object.add(leg);
    }
    this.tail = new THREE.Group();
    this.tail.position.set(0, 0.32, -0.28);
    const t = mesh(new THREE.CapsuleGeometry(0.035, 0.3, 4, 6), fur, 0, 0.15, -0.05);
    t.rotation.x = -0.5;
    this.tail.add(t);
    this.object.add(body, head, muzzle, this.tail);
    this.object.position.set(3, 0, 7);
    this.pickTarget();
    finish(this.object, 0.02);
  }

  private pickTarget(): void {
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 3 + Math.random() * 6;
      const x = Math.cos(a) * r;
      const z = 2 + Math.sin(a) * r;
      if (Math.hypot(x, z - 4.5) > 2.8 && z > -0.5) {
        this.target.set(x, 0, z);
        return;
      }
    }
  }

  update(dt: number, time: number): void {
    this.tail.rotation.z = Math.sin(time * 2) * 0.4;
    const p = this.object.position;
    const d = this.target.clone().sub(p);
    d.y = 0;
    const dist = d.length();
    if (this.wait > 0) {
      this.wait -= dt;
      if (this.wait <= 0) this.pickTarget();
      this.legs.forEach((l) => (l.rotation.x = 0));
      return;
    }
    if (dist < 0.2) {
      this.wait = 2 + Math.random() * 5;
      return;
    }
    d.normalize();
    p.addScaledVector(d, dt * 0.9);
    const heading = Math.atan2(d.x, d.z);
    let diff = heading - this.object.rotation.y;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    this.object.rotation.y += diff * Math.min(1, dt * 6);
    this.phase += dt * 10;
    this.legs.forEach((l, i) => (l.rotation.x = Math.sin(this.phase + (i % 2 ? Math.PI : 0)) * 0.5));
  }
}

// ---------------------------------------------------------------- Laternenkette
class LanternString implements Decor {
  readonly object = new THREE.Group();
  private bulbs: Array<THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>> = [];
  private colors = [0xffd27a, 0x8fe3d8, 0xf6a5c0];

  constructor() {
    const posts: Array<[number, number]> = [[-10.5, -2], [-10, 5.5], [-7.5, 8], [7.5, 8], [10, 5.5], [11.5, -3.5]];
    const geo = new THREE.SphereGeometry(0.09, 8, 6);
    for (let s = 0; s < posts.length - 1; s++) {
      const [x1, z1] = posts[s];
      const [x2, z2] = posts[s + 1];
      const pts: THREE.Vector3[] = [];
      const n = Math.max(6, Math.round(Math.hypot(x2 - x1, z2 - z1) / 0.9));
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const sag = Math.sin(t * Math.PI) * 0.6;
        pts.push(new THREE.Vector3(x1 + (x2 - x1) * t, 2.7 - sag, z1 + (z2 - z1) * t));
      }
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x3b2f45 }));
      this.object.add(line);
      pts.slice(1, -1).forEach((p, i) => {
        const b = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
        b.position.copy(p).y -= 0.12;
        b.userData.color = this.colors[(i + s) % 3];
        this.bulbs.push(b);
        this.object.add(b);
      });
    }
  }

  update(_dt: number, time: number, night: number): void {
    const base = 1 + night * (GLOW_INTENSITY - 1);
    this.bulbs.forEach((b, i) => b.material.color.set(b.userData.color).multiplyScalar(base * (0.85 + 0.15 * Math.sin(time * 2 + i))));
  }
}

// ---------------------------------------------------------------- Vögel um den Lichtturm
class Birds implements Decor {
  readonly object = new THREE.Group();
  private birds: Array<{ g: THREE.Group; wings: THREE.Mesh[]; r: number; h: number; speed: number; off: number }> = [];

  constructor(private center: THREE.Vector3) {
    const body = toon(Palette.white);
    const wing = toon(0xe8e2d4);
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group();
      const b = mesh(new THREE.SphereGeometry(0.12, 8, 6), body);
      b.scale.set(0.8, 0.7, 1.4);
      const beak = mesh(new THREE.ConeGeometry(0.03, 0.08, 4), toon(Palette.gold), 0, 0, 0.18);
      beak.rotation.x = Math.PI / 2;
      const wings = [-1, 1].map((side) => {
        const w = mesh(new THREE.BoxGeometry(0.3, 0.02, 0.14), wing, side * 0.16, 0.02, 0);
        w.geometry.translate(side * 0.0, 0, 0);
        return w;
      });
      g.add(b, beak, ...wings);
      finish(g, 0.015);
      this.object.add(g);
      this.birds.push({ g, wings, r: 2.4 + i * 0.35, h: 7.5 + (i % 3) * 0.6, speed: 0.5 + i * 0.07, off: i * 1.3 });
    }
  }

  update(_dt: number, time: number, night: number): void {
    this.object.visible = night < 0.6;
    if (!this.object.visible) return;
    for (const b of this.birds) {
      const a = time * b.speed + b.off;
      b.g.position.set(this.center.x + Math.cos(a) * b.r, b.h + Math.sin(time * 1.3 + b.off) * 0.3, this.center.z + Math.sin(a) * b.r);
      b.g.rotation.y = -a; // tangential
      const flap = Math.sin(time * 12 + b.off) * 0.7;
      b.wings[0].rotation.z = flap;
      b.wings[1].rotation.z = -flap;
    }
  }
}

// ---------------------------------------------------------------- Teppich
function carpet(pos: THREE.Vector3): Decor {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const g = c.getContext('2d')!;
  g.fillStyle = '#b5524a';
  g.fillRect(0, 0, 256, 160);
  g.strokeStyle = '#f2c46d';
  g.lineWidth = 10;
  g.strokeRect(12, 12, 232, 136);
  g.fillStyle = '#2e8f8a';
  g.beginPath();
  for (let i = 0; i < 16; i++) {
    const r = i % 2 ? 26 : 44;
    const a = (i / 16) * Math.PI * 2;
    g.lineTo(128 + Math.cos(a) * r, 80 + Math.sin(a) * r);
  }
  g.fill();
  g.fillStyle = '#f2c46d';
  g.beginPath();
  g.arc(128, 80, 16, 0, Math.PI * 2);
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.4), new THREE.MeshToonMaterial({ map: tex }));
  m.rotation.x = -Math.PI / 2;
  m.position.copy(pos).setY(0.02);
  m.receiveShadow = true;
  return { object: m };
}

// ---------------------------------------------------------------- Trophäe
function trophy(pos: THREE.Vector3): Decor {
  const g = new THREE.Group();
  g.position.copy(pos);
  const gold = toon(Palette.gold, { emissive: 0x6b4a10, emissiveIntensity: 0.4 });
  g.add(mesh(cyl(0.45, 0.5, 0.6, 8), toon(Palette.beige), 0, 0.3, 0));
  g.add(mesh(cyl(0.18, 0.25, 0.15, 12), gold, 0, 0.68, 0));
  g.add(mesh(cyl(0.05, 0.06, 0.3, 8), gold, 0, 0.9, 0));
  const cup = mesh(new THREE.SphereGeometry(0.3, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), gold, 0, 1.35, 0);
  cup.rotation.x = Math.PI;
  g.add(cup);
  for (const x of [-0.32, 0.32]) {
    const h = mesh(new THREE.TorusGeometry(0.12, 0.03, 6, 12, Math.PI), gold, x, 1.25, 0);
    h.rotation.z = x > 0 ? -Math.PI / 2 : Math.PI / 2;
    g.add(h);
  }
  finish(g);
  const halo = createHalo(0xffe0a0, 2.2);
  halo.position.y = 1.3;
  halo.material.opacity = 0.4;
  g.add(halo);
  return {
    object: g,
    update: (_dt, time) => {
      halo.material.opacity = 0.3 + 0.1 * Math.sin(time * 2);
    },
  };
}

// ---------------------------------------------------------------- Schmetterlinge
class Butterflies implements Decor {
  readonly object = new THREE.Group();
  private items: Array<{ g: THREE.Group; wings: THREE.Mesh[]; off: number }> = [];

  constructor(private center: THREE.Vector3) {
    const colors = [0xf6a5c0, 0x8fe3d8, 0xffd27a, 0xc7a6ef, 0xffffff, 0xf5b38a];
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      const mat = new THREE.MeshToonMaterial({ color: colors[i], side: THREE.DoubleSide });
      const wings = [-1, 1].map((side) => {
        const geo = new THREE.CircleGeometry(0.1, 8);
        geo.translate(side * 0.1, 0, 0);
        const w = new THREE.Mesh(geo, mat);
        w.rotation.x = -Math.PI / 2;
        return w;
      });
      g.add(...wings);
      this.object.add(g);
      this.items.push({ g, wings, off: i * 1.7 });
    }
  }

  update(_dt: number, time: number, night: number): void {
    this.object.visible = night < 0.55;
    if (!this.object.visible) return;
    for (const b of this.items) {
      const t = time * 0.5 + b.off;
      b.g.position.set(this.center.x + Math.sin(t) * 4.5, 0.6 + Math.abs(Math.sin(t * 2.3)) * 0.8, this.center.z + Math.sin(t * 1.7) * 1.4);
      b.g.rotation.y = Math.cos(t) * 1.5;
      const f = Math.sin(time * 18 + b.off) * 1.1;
      b.wings[0].rotation.y = f;
      b.wings[1].rotation.y = -f;
    }
  }
}

// ---------------------------------------------------------------- Enten
class Ducks implements Decor {
  readonly object = new THREE.Group();
  private ducks: THREE.Group[] = [];

  constructor(private center: THREE.Vector3) {
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      const small = i > 0;
      const body = mesh(new THREE.SphereGeometry(0.22, 12, 8), toon(small ? 0xf5e08a : Palette.white), 0, 0.12, 0);
      body.scale.set(0.9, 0.7, 1.3);
      const head = mesh(new THREE.SphereGeometry(0.12, 10, 8), toon(small ? 0xf5e08a : 0x3f8f6a), 0, 0.33, 0.2);
      const beak = mesh(new THREE.ConeGeometry(0.04, 0.1, 6), toon(0xf09a3a), 0, 0.31, 0.33);
      beak.rotation.x = Math.PI / 2;
      g.add(body, head, beak);
      if (small) g.scale.setScalar(0.6);
      finish(g, 0.02);
      this.object.add(g);
      this.ducks.push(g);
    }
  }

  update(_dt: number, time: number): void {
    this.ducks.forEach((d, i) => {
      const a = time * 0.25 - i * 0.35;
      d.position.set(this.center.x + Math.cos(a) * 1.8, 0.04 + Math.sin(time * 2 + i) * 0.02, this.center.z + Math.sin(a) * 1.5);
      d.rotation.y = -a + Math.PI; // Schwimmrichtung
    });
  }
}

// ---------------------------------------------------------------- Granatapfelbaum
function pomegranate(pos: THREE.Vector3): Decor {
  const g = new THREE.Group();
  g.position.copy(pos);
  const trunk = mesh(cyl(0.14, 0.22, 1.6, 7), toon(Palette.trunk), 0, 0.8, 0);
  trunk.rotation.z = 0.08;
  g.add(trunk);
  const leaf = toon(0x5fae6e);
  for (const [x, y, z, r] of [[0, 2.1, 0, 0.95], [0.6, 1.9, 0.2, 0.7], [-0.6, 1.85, -0.1, 0.7], [0.1, 2.5, -0.3, 0.65]] as const) {
    g.add(mesh(new THREE.IcosahedronGeometry(r, 1), leaf, x, y, z));
  }
  const fruit = toon(0xd9433f);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    g.add(mesh(new THREE.SphereGeometry(0.11, 8, 6), fruit, Math.cos(a) * 0.85, 1.75 + (i % 3) * 0.25, Math.sin(a) * 0.75));
  }
  finish(g, 0.03);
  return { object: g };
}
