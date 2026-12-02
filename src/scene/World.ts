import * as THREE from 'three';
import { Palette } from './palette';
import { Sky } from './Sky';
import { toon } from './toon';
import { mulberry32 } from '../core/random';
import type { Quality } from '../core/device';
import type { Env } from './DayNight';
import { windowMaterial } from './architecture';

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

  private windowGlow = new THREE.Color(0xffb35a);

  /** Übernimmt die Stimmung des Tag-Nacht-Zyklus. `lightDir` zeigt zur Sonne bzw. zum Mond. */
  applyEnv(env: Env, lightDir: THREE.Vector3): void {
    this.sky.uniforms.topColor.value.copy(env.skyTop);
    this.sky.uniforms.horizonColor.value.copy(env.skyHorizon);
    (this.scene.fog as THREE.Fog).color.copy(env.fog);
    this.hemi.color.copy(env.hemiSky);
    this.hemi.groundColor.copy(env.hemiGround);
    this.hemi.intensity = env.hemiInt;
    this.sun.color.copy(env.sunColor);
    this.sun.intensity = env.sunInt;
    this.sunOffset.copy(lightDir).multiplyScalar(25);
    // Fenster und Bögen leuchten nachts warm
    windowMaterial().emissive.copy(this.windowGlow).multiplyScalar(Math.max(0, env.night - 0.2) * 0.9);
  }

  /** Sonne + Schattenkamera folgen dem Spieler, damit die Schatten-Map scharf bleibt. */
  follow(target: THREE.Vector3): void {
    this.sun.target.position.copy(target);
    this.sun.position.copy(target).add(this.sunOffset);
  }
}
