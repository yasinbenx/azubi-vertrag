import type * as THREE from 'three';

/** Einfache 2D-Kollision auf der Bodenebene (x/z): Kreise und achsenparallele Rechtecke. */
export type Collider =
  | { kind: 'circle'; x: number; z: number; r: number }
  | { kind: 'box'; minX: number; maxX: number; minZ: number; maxZ: number };

/** Schiebt `pos` (Kreis mit `radius`) aus allen Collidern heraus. */
export function resolveCollisions(pos: THREE.Vector3, radius: number, colliders: readonly Collider[]): void {
  for (let iter = 0; iter < 2; iter++) {
    for (const c of colliders) {
      if (c.kind === 'circle') {
        const dx = pos.x - c.x;
        const dz = pos.z - c.z;
        const min = c.r + radius;
        const d2 = dx * dx + dz * dz;
        if (d2 < min * min) {
          const d = Math.sqrt(d2) || 1e-4;
          pos.x = c.x + (dx / d) * min;
          pos.z = c.z + (dz / d) * min;
        }
      } else {
        const cx = Math.max(c.minX, Math.min(pos.x, c.maxX));
        const cz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
        const dx = pos.x - cx;
        const dz = pos.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 > 1e-8) {
          if (d2 < radius * radius) {
            const d = Math.sqrt(d2);
            pos.x = cx + (dx / d) * radius;
            pos.z = cz + (dz / d) * radius;
          }
        } else {
          // Mittelpunkt liegt im Rechteck: auf kürzestem Weg hinaus
          const pushes = [
            { v: pos.x - c.minX + radius, ax: 'x', s: -1 },
            { v: c.maxX - pos.x + radius, ax: 'x', s: 1 },
            { v: pos.z - c.minZ + radius, ax: 'z', s: -1 },
            { v: c.maxZ - pos.z + radius, ax: 'z', s: 1 },
          ].sort((a, b) => a.v - b.v)[0];
          if (pushes.ax === 'x') pos.x += pushes.s * pushes.v;
          else pos.z += pushes.s * pushes.v;
        }
      }
    }
  }
}
