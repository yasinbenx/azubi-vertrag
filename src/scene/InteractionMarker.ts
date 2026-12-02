import * as THREE from 'three';
import { addOutline } from './toon';

/** Schwebender, leuchtender Diamant über dem aktuell erreichbaren Interaktionspunkt. */
export class InteractionMarker {
  readonly object: THREE.Mesh;
  private target: THREE.Vector3 | null = null;
  private height = 2;
  private appear = 0;

  constructor() {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb52e).multiplyScalar(1.15) });
    this.object = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), mat);
    this.object.scale.set(1, 1.5, 1);
    this.object.visible = false;
    addOutline(this.object, 0.04);
  }

  setTarget(position: THREE.Vector3 | null, height = 2): void {
    if (position && position !== this.target) this.appear = 0;
    this.target = position;
    this.height = height;
  }

  update(dt: number, time: number): void {
    if (!this.target) {
      this.object.visible = false;
      return;
    }
    this.appear = Math.min(1, this.appear + dt * 4);
    const s = THREE.MathUtils.smoothstep(this.appear, 0, 1);
    this.object.visible = true;
    this.object.position.set(this.target.x, this.height + Math.sin(time * 3) * 0.12, this.target.z);
    this.object.rotation.y = time * 2;
    this.object.scale.set(s, s * 1.5, s);
  }
}
