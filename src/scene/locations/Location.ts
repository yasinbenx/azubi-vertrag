import * as THREE from 'three';
import type { Collider } from '../../game/Collision';
import type { Area, Interactable } from '../../game/InteractionSystem';
import type { LocationId } from '../../data/habits';

/**
 * Basisklasse für einen Ort im Dorf. Der Ort wird in lokalen Koordinaten gebaut
 * (Eingang/Vorderseite zeigt nach +Z) und per Position/Drehung platziert.
 * Collider und Interaktionspunkte werden automatisch in Weltkoordinaten umgerechnet.
 */
export abstract class Location {
  readonly root = new THREE.Group();
  readonly colliders: Collider[] = [];
  readonly interactables: Interactable[] = [];
  readonly area: Area;

  constructor(readonly id: LocationId, readonly name: string, x: number, z: number, rotationY: number, areaRadius: number) {
    this.root.name = id;
    this.root.position.set(x, 0, z);
    this.root.rotation.y = rotationY;
    this.root.updateMatrixWorld(true);
    this.area = { id, name, center: new THREE.Vector3(x, 0, z), radius: areaRadius };
  }

  /** Lokale Bodenkoordinate → Welt. */
  protected toWorld(lx: number, lz: number, y = 0): THREE.Vector3 {
    return new THREE.Vector3(lx, y, lz).applyMatrix4(this.root.matrixWorld);
  }

  protected addCircleCollider(lx: number, lz: number, r: number): void {
    const p = this.toWorld(lx, lz);
    this.colliders.push({ kind: 'circle', x: p.x, z: p.z, r });
  }

  /** Rechteck in lokalen Koordinaten (Drehungen in 90°-Schritten bleiben exakt). */
  protected addBoxCollider(lx: number, lz: number, sx: number, sz: number): void {
    const pts = [
      this.toWorld(lx - sx / 2, lz - sz / 2),
      this.toWorld(lx + sx / 2, lz - sz / 2),
      this.toWorld(lx - sx / 2, lz + sz / 2),
      this.toWorld(lx + sx / 2, lz + sz / 2),
    ];
    this.colliders.push({
      kind: 'box',
      minX: Math.min(...pts.map((p) => p.x)),
      maxX: Math.max(...pts.map((p) => p.x)),
      minZ: Math.min(...pts.map((p) => p.z)),
      maxZ: Math.max(...pts.map((p) => p.z)),
    });
  }

  protected addInteractable(id: string, label: string, lx: number, lz: number, radius = 1.6, markerHeight = 2.2): void {
    this.interactables.push({ id, label, position: this.toWorld(lx, lz), radius, markerHeight });
  }

  /** Für Animationen (wird jeden Frame aufgerufen). */
  update(_dt: number, _time: number): void {}
}
