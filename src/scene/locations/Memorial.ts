import * as THREE from 'three';
import { Location } from './Location';
import { Palette } from '../palette';
import { addOutline, GLOW_INTENSITY, toon } from '../toon';
import { cyl, mesh, starGeometry } from '../architecture';
import { createHalo } from '../effects/glowTexture';

export type RecordKey = 'prayers' | 'quran' | 'gym' | 'oasis';

const STONES: Array<{ key: RecordKey; label: string; icon: string }> = [
  { key: 'prayers', label: 'Gebete', icon: '🕌' },
  { key: 'quran', label: 'Quran', icon: '📖' },
  { key: 'gym', label: 'Training', icon: '💪' },
  { key: 'oasis', label: 'Oase', icon: '🌿' },
];

/** Meilensteine, an denen die Steine verziert werden. */
export const MILESTONES = [7, 30, 100] as const;

interface Stone {
  group: THREE.Group;
  body: THREE.Mesh;
  cap: THREE.Mesh;
  band: THREE.Mesh;
  gem: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  halo: THREE.Sprite;
  plaque: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  height: number;
  targetHeight: number;
  value: number;
}

/**
 * Denkmal-Hain: ein Stein pro Gewohnheit, der mit dem Rekord wächst.
 * Ab 7 Tagen goldene Kappe, ab 30 ein goldenes Band, ab 100 ein leuchtender Kristall.
 * Rekorde gehen nie verloren – das Denkmal schrumpft nie.
 */
export class Memorial extends Location {
  private stones: Stone[] = [];

  constructor() {
    super('memorial', 'Denkmal der Rekorde', -12.8, -5.6, 0.35, 4);
    const r = this.root;

    const base = mesh(cyl(3.0, 3.2, 0.25, 24), toon(Palette.sand), 0, 0.125, 0);
    r.add(base);
    const star = new THREE.Mesh(starGeometry(8, 1.1, 0.8), toon(Palette.turquoise));
    star.rotation.x = -Math.PI / 2;
    star.position.set(0, 0.26, 1.6);
    star.userData.noOutline = true;
    r.add(star);

    STONES.forEach((def, i) => {
      const x = -1.95 + i * 1.3;
      const z = -0.6 + Math.abs(i - 1.5) * 0.35; // leichter Bogen
      const group = new THREE.Group();
      group.position.set(x, 0.25, z);
      group.rotation.y = -(i - 1.5) * 0.12;
      group.userData.dynamic = true;

      const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1, 0.45), toon(0xd9cdb8));
      body.castShadow = true;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.64, 0.4, 4), toon(Palette.gold));
      cap.rotation.y = Math.PI / 4;
      cap.scale.z = 0.5;
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 0.5), toon(Palette.gold));
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      gem.userData.noOutline = true;
      const halo = createHalo(0xfff0b0, 1.6);

      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.74), new THREE.MeshBasicMaterial({ map: texture, transparent: true }));
      plaque.userData.noOutline = true;

      group.add(body, cap, band, gem, halo, plaque);
      addOutline(group, 0.025);
      r.add(group);
      this.addCircleCollider(x, z, 0.55);
      this.stones.push({ group, body, cap, band, gem, halo, plaque, canvas, texture, height: 0.6, targetHeight: 0.6, value: -1 });
      this.drawPlaque(this.stones[i], def, 0);
    });
    this.addCircleCollider(0, 0, 1.2);
    this.layout();
  }

  /** Stein-Höhe aus dem Rekord: 0.6 (leer) bis ~3 m (100+ Tage). */
  static heightFor(days: number): number {
    return 0.6 + 2.4 * (1 - Math.exp(-days / 35));
  }

  setRecords(records: Record<RecordKey, number>, instant = false): void {
    STONES.forEach((def, i) => {
      const s = this.stones[i];
      const v = records[def.key] ?? 0;
      if (v !== s.value) {
        s.value = v;
        s.targetHeight = Memorial.heightFor(v);
        if (instant) s.height = s.targetHeight;
        this.drawPlaque(s, def, v);
      }
      s.cap.visible = v >= MILESTONES[0];
      s.band.visible = v >= MILESTONES[1];
      s.gem.visible = v >= MILESTONES[2];
      s.halo.visible = v >= MILESTONES[2];
    });
    this.layout();
  }

  private drawPlaque(s: Stone, def: (typeof STONES)[number], days: number): void {
    const g = s.canvas.getContext('2d')!;
    g.clearRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(255, 249, 239, 0.92)';
    g.strokeStyle = '#2b2238';
    g.lineWidth = 8;
    g.beginPath();
    g.roundRect(8, 8, 240, 240, 36);
    g.fill();
    g.stroke();
    g.textAlign = 'center';
    g.fillStyle = '#2b2238';
    g.font = '56px system-ui, sans-serif';
    g.fillText(def.icon, 128, 76);
    g.font = '900 84px system-ui, sans-serif';
    g.fillText(String(days), 128, 166);
    g.font = '700 30px system-ui, sans-serif';
    g.fillStyle = '#6b5b72';
    g.fillText(days === 1 ? `${def.label} · Tag` : `${def.label} · Tage`, 128, 216);
    s.texture.needsUpdate = true;
  }

  /** Positioniert Kappe, Band, Kristall und Tafel passend zur aktuellen Höhe. */
  private layout(): void {
    for (const s of this.stones) {
      const h = s.height;
      s.body.scale.y = h;
      s.body.position.y = h / 2;
      s.cap.position.y = h + 0.2;
      s.band.position.y = h * 0.82;
      s.gem.position.y = h + 0.7;
      s.halo.position.y = h + 0.7;
      s.plaque.position.set(0, Math.min(0.55, h * 0.5), 0.235);
    }
  }

  update(dt: number, time: number): void {
    let moving = false;
    for (const s of this.stones) {
      if (Math.abs(s.height - s.targetHeight) > 0.002) {
        s.height = THREE.MathUtils.damp(s.height, s.targetHeight, 1.5, dt);
        moving = true;
      }
      if (s.gem.visible) {
        s.gem.rotation.y = time * 1.5;
        s.gem.material.color.set(0xfff0b0).multiplyScalar(GLOW_INTENSITY * (0.8 + 0.2 * Math.sin(time * 2)));
        s.halo.material.opacity = 0.5;
      }
    }
    if (moving) this.layout();
  }
}
