import * as THREE from 'three';

/** Schräg-von-oben-Kamera, die dem Ziel weich folgt. Im Hochformat etwas weiter weg. */
export class CameraRig {
  readonly camera: THREE.PerspectiveCamera;
  /** Feste Blickrichtung (Yaw) – die Steuerung ist relativ dazu. */
  readonly yaw = 0;
  private focus = new THREE.Vector3();
  private offset = new THREE.Vector3();

  constructor() {
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 1000);
    this.resize();
  }

  resize(): void {
    const aspect = window.innerWidth / window.innerHeight;
    this.camera.aspect = aspect;
    // Hochformat: weiter weg und steiler, damit genug vom Dorf sichtbar ist
    const portrait = aspect < 1;
    const dist = portrait ? 15 : 13;
    const pitch = portrait ? 0.95 : 0.82; // Radiant über dem Horizont
    this.offset.set(Math.sin(this.yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, Math.cos(this.yaw) * Math.cos(pitch) * dist);
    this.camera.fov = portrait ? 50 : 40;
    this.camera.updateProjectionMatrix();
  }

  snap(target: THREE.Vector3): void {
    this.focus.copy(target);
    this.apply();
  }

  update(dt: number, target: THREE.Vector3): void {
    this.focus.x = THREE.MathUtils.damp(this.focus.x, target.x, 4, dt);
    this.focus.y = THREE.MathUtils.damp(this.focus.y, target.y, 4, dt);
    this.focus.z = THREE.MathUtils.damp(this.focus.z, target.z, 4, dt);
    this.apply();
  }

  private apply(): void {
    this.camera.position.copy(this.focus).add(this.offset);
    this.camera.lookAt(this.focus.x, this.focus.y + 0.8, this.focus.z);
  }
}
