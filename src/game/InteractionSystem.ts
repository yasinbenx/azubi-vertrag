import type * as THREE from 'three';

/** Ein Punkt in der Welt, an dem man eine Gewohnheit abhaken kann. */
export interface Interactable {
  /** Habit-ID (siehe data/habits.ts). */
  id: string;
  label: string;
  position: THREE.Vector3;
  radius: number;
  /** Höhe des schwebenden Markers über dem Punkt. */
  markerHeight: number;
}

/** Ein benannter Bereich (für das Orts-Banner beim Betreten). */
export interface Area {
  id: string;
  name: string;
  center: THREE.Vector3;
  radius: number;
}

/** Findet den nächsten erreichbaren Interaktionspunkt und den aktuellen Bereich. */
export class InteractionSystem {
  current: Interactable | null = null;
  currentArea: Area | null = null;

  constructor(private interactables: readonly Interactable[], private areas: readonly Area[]) {}

  /** Liefert true, wenn sich das Ziel geändert hat. */
  update(player: THREE.Vector3): { targetChanged: boolean; enteredArea: Area | null } {
    let best: Interactable | null = null;
    let bestD = Infinity;
    for (const it of this.interactables) {
      const d = Math.hypot(player.x - it.position.x, player.z - it.position.z);
      if (d < it.radius && d < bestD) {
        best = it;
        bestD = d;
      }
    }
    const targetChanged = best !== this.current;
    this.current = best;

    let area: Area | null = null;
    for (const a of this.areas) {
      if (Math.hypot(player.x - a.center.x, player.z - a.center.z) < a.radius) area = a;
    }
    const enteredArea = area && area !== this.currentArea ? area : null;
    this.currentArea = area;
    return { targetChanged, enteredArea };
  }
}
