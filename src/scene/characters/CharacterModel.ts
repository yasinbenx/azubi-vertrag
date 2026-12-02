import type * as THREE from 'three';

/**
 * Austauschbare Schnittstelle für das Charaktermodell.
 * Ein späteres GLB-Modell muss nur dieses Interface implementieren
 * (z.B. mit AnimationMixer: Idle/Walk-Clips über `speed` überblenden).
 */
export interface CharacterModel {
  /** Wurzelobjekt; Füße stehen bei y = 0, Blickrichtung +Z. */
  readonly object: THREE.Object3D;
  /** speed: 0 = steht, 1 = volle Laufgeschwindigkeit. */
  update(dt: number, speed: number): void;
  /** 0..1 – wie kräftig der Charakter ist (für den Trainingsplatz, Meilenstein 4). */
  setStrength?(value: number): void;
  /** Freigeschaltete Kleidung (Belohnungen). */
  setOutfit?(outfit: Outfit): void;
}

export interface Outfit {
  headband: boolean;
  vest: boolean;
  cape: boolean;
}
