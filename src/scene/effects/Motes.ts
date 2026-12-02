import * as THREE from 'three';
import { glowTexture } from './glowTexture';

/** Langsam aufsteigende Lichtfunken in einem zylindrischen Bereich. Mit `intensity` ein-/ausblendbar. */
export class Motes {
  readonly points: THREE.Points;
  private positions: Float32Array;
  private speeds: Float32Array;
  private material: THREE.PointsMaterial;
  private intensity = 0;
  target = 0;

  constructor(
    private center: THREE.Vector3,
    private radius: number,
    private height: number,
    count = 70,
    color = 0xffd27a,
    /** Steiggeschwindigkeit und seitliches Schweben (Glühwürmchen: langsam, viel Schweben). */
    private rise = 1,
    private wobble = 0.15,
  ) {
    this.positions = new Float32Array(count * 3);
    this.speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) this.respawn(i, Math.random() * height);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.material = new THREE.PointsMaterial({
      map: glowTexture(),
      color: new THREE.Color(color).multiplyScalar(3),
      size: 0.35,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
    this.points.visible = false;
    this.points.userData.dynamic = true;
  }

  private respawn(i: number, y = 0): void {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * this.radius;
    this.positions[i * 3] = this.center.x + Math.cos(a) * r;
    this.positions[i * 3 + 1] = this.center.y + y;
    this.positions[i * 3 + 2] = this.center.z + Math.sin(a) * r;
    this.speeds[i] = (0.4 + Math.random() * 0.6) * this.rise;
  }

  update(dt: number, time: number): void {
    this.intensity = THREE.MathUtils.damp(this.intensity, this.target, 1.5, dt);
    this.points.visible = this.intensity > 0.01;
    if (!this.points.visible) return;
    this.material.opacity = this.intensity;
    const n = this.speeds.length;
    for (let i = 0; i < n; i++) {
      const iy = i * 3 + 1;
      this.positions[iy] += this.speeds[i] * dt;
      this.positions[i * 3] += Math.sin(time + i) * this.wobble * dt;
      this.positions[i * 3 + 2] += Math.cos(time * 0.8 + i * 1.7) * this.wobble * dt;
      if (this.positions[iy] > this.center.y + this.height) this.respawn(i);
    }
    (this.points.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  }
}
