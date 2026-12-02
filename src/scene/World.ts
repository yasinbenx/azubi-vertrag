import * as THREE from 'three';
import { Palette } from './palette';
import { Sky } from './Sky';
import { toon } from './toon';
import { mulberry32 } from '../core/random';
import type { Quality } from '../core/device';

/** Umgebung: Himmel, Licht, Wiese und ferne Dünen. Das Dorf selbst steckt in Village. */
export class World {
  readonly scene = new THREE.Scene();
  readonly sky = new Sky();
  readonly sun: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  private sunOffset = new THREE.Vector3(12, 20, 8);

  constructor(quality: Quality) {
    const s = this.scene;
    s.add(this.sky.mesh);
    s.fog = new THREE.Fog(0xfbe3c4, 40, 110);

    this.hemi = new THREE.HemisphereLight(0xdff3ff, 0xe9c99a, 1.05);
    s.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xfff1d6, 1.7);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(quality.shadowMapSize, quality.shadowMapSize);
    const c = this.sun.shadow.camera;
    c.left = -20; c.right = 20; c.top = 20; c.bottom = -20; c.near = 1; c.far = 70;
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.03;
    s.add(this.sun, this.sun.target);

    const grass = new THREE.Mesh(new THREE.CircleGeometry(160, 48), toon(Palette.grass));
    grass.rotation.x = -Math.PI / 2;
    grass.receiveShadow = true;
    s.add(grass);

    // Sanfte Dünen am Horizont
    const rand = mulberry32(3);
    const duneMat = toon(Palette.sand);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + rand() * 0.2;
      const r = 48 + rand() * 20;
      const d = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), duneMat);
      d.scale.set(10 + rand() * 10, 3 + rand() * 5, 8 + rand() * 6);
      d.position.set(Math.cos(a) * r, -0.5, Math.sin(a) * r);
      d.rotation.y = rand() * Math.PI;
      s.add(d);
    }
  }

  /** Sonne + Schattenkamera folgen dem Spieler, damit die Schatten-Map scharf bleibt. */
  follow(target: THREE.Vector3): void {
    this.sun.target.position.copy(target);
    this.sun.position.copy(target).add(this.sunOffset);
  }
}
