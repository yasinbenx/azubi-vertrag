import * as THREE from 'three';
import type { CharacterModel } from '../scene/characters/CharacterModel';
import { resolveCollisions, type Collider } from './Collision';

/** Bewegt den Charakter anhand der Eingabe (relativ zur Kamera), dreht ihn weich in Laufrichtung. */
export class PlayerController {
  readonly position = new THREE.Vector3();
  private heading = 0;
  readonly velocity = new THREE.Vector3();
  readonly maxSpeed = 4.2;

  readonly radius = 0.38;

  constructor(private model: CharacterModel, private bounds: { radius: number }, private colliders: readonly Collider[] = []) {}

  update(dt: number, move: { x: number; y: number }, cameraYaw: number): void {
    // Bildschirm-Achse -> Welt (Kamera schaut Richtung -Z bei yaw 0)
    const cos = Math.cos(cameraYaw);
    const sin = Math.sin(cameraYaw);
    const wx = move.x * cos - move.y * sin;
    const wz = -move.y * cos - move.x * sin;
    const mag = Math.min(1, Math.hypot(move.x, move.y));

    const target = new THREE.Vector3(wx, 0, wz).multiplyScalar(this.maxSpeed);
    const accel = mag > 0 ? 12 : 10;
    this.velocity.x = THREE.MathUtils.damp(this.velocity.x, target.x, accel, dt);
    this.velocity.z = THREE.MathUtils.damp(this.velocity.z, target.z, accel, dt);

    this.position.addScaledVector(this.velocity, dt);
    // Weiche Begrenzung auf die Dorffläche
    const r = Math.hypot(this.position.x, this.position.z);
    if (r > this.bounds.radius) this.position.multiplyScalar(this.bounds.radius / r);
    resolveCollisions(this.position, this.radius, this.colliders);

    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    if (speed > 0.15) {
      const desired = Math.atan2(this.velocity.x, this.velocity.z);
      let diff = desired - this.heading;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      this.heading += diff * Math.min(1, dt * 12);
    }

    this.model.object.position.copy(this.position);
    this.model.object.rotation.y = this.heading;
    this.model.update(dt, speed / this.maxSpeed);
  }
}
