import * as THREE from 'three';
import { glowTexture } from './glowTexture';

export type BurstKind = 'light' | 'petals' | 'sparks' | 'gold';

let petalTex: THREE.Texture | null = null;
function petalTexture(): THREE.Texture {
  if (petalTex) return petalTex;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  g.beginPath();
  g.ellipse(16, 16, 7, 13, 0.5, 0, Math.PI * 2);
  g.fill();
  petalTex = new THREE.CanvasTexture(c);
  return petalTex;
}

interface Active {
  points: THREE.Points;
  vel: Float32Array;
  age: number;
  life: number;
  gravity: number;
  drag: number;
  flutter: number;
}

const PALETTES: Record<BurstKind, number[]> = {
  light: [0xffe6a0, 0xfff4d0, 0xffd27a],
  gold: [0xffd27a, 0xffc04a, 0xfff0b0],
  sparks: [0xffb35a, 0xffe09a, 0x8fe3d8],
  petals: [0xf6a5c0, 0xffffff, 0xf5b38a, 0xc7a6ef],
};

/** Kurze Partikel-Explosion an einer Weltposition: Lichtfunken (Gebet/Quran), Blüten (Oase), Funken (Training). */
export class Bursts {
  private active: Active[] = [];

  constructor(private scene: THREE.Scene) {}

  spawn(pos: THREE.Vector3, kind: BurstKind, count = 46): void {
    const n = count;
    const positions = new Float32Array(n * 3);
    const colors = new Float32Array(n * 3);
    const vel = new Float32Array(n * 3);
    const pal = PALETTES[kind];
    const petals = kind === 'petals';
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      positions[i * 3] = pos.x + (Math.random() - 0.5) * 0.4;
      positions[i * 3 + 1] = pos.y + Math.random() * 0.4;
      positions[i * 3 + 2] = pos.z + (Math.random() - 0.5) * 0.4;
      const a = Math.random() * Math.PI * 2;
      const sp = petals ? 1 + Math.random() * 1.8 : 1.2 + Math.random() * 2.4;
      vel[i * 3] = Math.cos(a) * sp;
      vel[i * 3 + 1] = petals ? 2.5 + Math.random() * 2 : 1.5 + Math.random() * 3.5;
      vel[i * 3 + 2] = Math.sin(a) * sp;
      c.set(pal[i % pal.length]);
      if (!petals) c.multiplyScalar(3); // Leuchten → Bloom
      colors.set([c.r, c.g, c.b], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      map: petals ? petalTexture() : glowTexture(),
      size: petals ? 0.5 : 0.42,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: petals ? THREE.NormalBlending : THREE.AdditiveBlending,
      alphaTest: petals ? 0.1 : 0,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    this.scene.add(points);
    this.active.push({
      points,
      vel,
      age: 0,
      life: petals ? 2.6 : 1.6,
      gravity: petals ? 1.2 : -0.6, // Licht steigt auf, Blüten sinken
      drag: petals ? 1.6 : 1.2,
      flutter: petals ? 1.4 : 0.2,
    });
  }

  update(dt: number, time: number): void {
    for (let k = this.active.length - 1; k >= 0; k--) {
      const b = this.active[k];
      b.age += dt;
      const pos = b.points.geometry.getAttribute('position') as THREE.BufferAttribute;
      const p = pos.array as Float32Array;
      const damp = Math.exp(-b.drag * dt);
      for (let i = 0; i < b.vel.length; i += 3) {
        b.vel[i] = b.vel[i] * damp + Math.sin(time * 4 + i) * b.flutter * dt;
        b.vel[i + 1] = b.vel[i + 1] * damp - b.gravity * dt;
        b.vel[i + 2] = b.vel[i + 2] * damp + Math.cos(time * 3.3 + i) * b.flutter * dt;
        p[i] += b.vel[i] * dt;
        p[i + 1] = Math.max(0.05, p[i + 1] + b.vel[i + 1] * dt);
        p[i + 2] += b.vel[i + 2] * dt;
      }
      pos.needsUpdate = true;
      const mat = b.points.material as THREE.PointsMaterial;
      mat.opacity = 1 - THREE.MathUtils.smoothstep(b.age / b.life, 0.6, 1);
      if (b.age >= b.life) {
        this.scene.remove(b.points);
        b.points.geometry.dispose();
        mat.dispose();
        this.active.splice(k, 1);
      }
    }
  }
}
