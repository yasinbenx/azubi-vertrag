import * as THREE from 'three';

/** Schräg-von-oben-Kamera, die dem Ziel weich folgt. Im Hochformat etwas weiter weg. */
export class CameraRig {
  readonly camera: THREE.PerspectiveCamera;
  /** Feste Blickrichtung (Yaw) – die Steuerung ist relativ dazu. */
  readonly yaw = 0;
  private focus = new THREE.Vector3();
  private offset = new THREE.Vector3();
  /** Grundversatz des Blickpunkts nach Norden, damit hohe Gebäude ins Bild passen. */
  private lookAhead = 1.5;
  /** Weicher Vorausblick in Laufrichtung (Welt-x/z). */
  private lead = new THREE.Vector2();

  constructor() {
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 1000);
    this.resize();
  }

  resize(): void {
    const aspect = window.innerWidth / window.innerHeight;
    this.camera.aspect = aspect;
    // Hochformat: weiter weg und steiler, damit genug vom Dorf sichtbar ist
    const portrait = aspect < 1;
    const dist = portrait ? 24 : 20;
    const pitch = portrait ? 0.86 : 0.74; // Radiant über dem Horizont
    this.offset.set(Math.sin(this.yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, Math.cos(this.yaw) * Math.cos(pitch) * dist);
    this.camera.fov = portrait ? 50 : 36;
    this.lookAhead = portrait ? 2 : 1.5;
    this.camera.updateProjectionMatrix();
  }

  snap(target: THREE.Vector3): void {
    this.focus.copy(target);
    this.apply();
  }

  /** velocity: Laufgeschwindigkeit des Spielers – die Kamera schaut etwas voraus. */
  update(dt: number, target: THREE.Vector3, velocity?: THREE.Vector3): void {
    if (velocity) {
      this.lead.x = THREE.MathUtils.damp(this.lead.x, velocity.x * 0.7, 1.2, dt);
      this.lead.y = THREE.MathUtils.damp(this.lead.y, velocity.z * 0.7, 1.2, dt);
    }
    this.focus.x = THREE.MathUtils.damp(this.focus.x, target.x, 4, dt);
    this.focus.y = THREE.MathUtils.damp(this.focus.y, target.y, 4, dt);
    this.focus.z = THREE.MathUtils.damp(this.focus.z, target.z, 4, dt);
    this.apply();
  }

  private apply(): void {
    const fx = this.focus.x - Math.sin(this.yaw) * this.lookAhead + this.lead.x;
    const fz = this.focus.z - Math.cos(this.yaw) * this.lookAhead + this.lead.y;
    this.camera.position.set(fx, this.focus.y, fz).add(this.offset);
    this.camera.lookAt(fx, this.focus.y + 0.8, fz);
  }
}
