import * as THREE from 'three';
import { Palette } from '../palette';
import { addOutline, setShadows, toon } from '../toon';
import type { CharacterModel, Outfit } from './CharacterModel';

/** Süßer Low-Poly-Junge aus Grundformen (Chibi-Proportionen: großer Kopf, kleiner Körper). */
export class PrimitiveBoy implements CharacterModel {
  readonly object = new THREE.Group();

  private body = new THREE.Group();     // alles oberhalb der Hüfte (wippt beim Laufen)
  private torso!: THREE.Mesh;
  private head = new THREE.Group();
  private legL = new THREE.Group();
  private legR = new THREE.Group();
  private armL = new THREE.Group();
  private armR = new THREE.Group();
  private phase = 0;
  private blend = 0;   // weicher Übergang Idle <-> Laufen
  private time = 0;
  private blinkTimer = 2;
  private eyes: THREE.Mesh[] = [];
  private outfit: Partial<Record<keyof Outfit, THREE.Object3D>> = {};
  private cape: THREE.Group | null = null;
  private speed = 0;

  constructor() {
    const skin = toon(Palette.skin);
    const tunic = toon(Palette.turquoise);
    const pants = toon(Palette.beige);
    const shoes = toon(Palette.trunk);
    const hair = toon(Palette.hair);
    const cap = toon(Palette.white);
    const belt = toon(Palette.gold);
    const dark = new THREE.MeshBasicMaterial({ color: 0x241a2e });
    const cheek = new THREE.MeshBasicMaterial({ color: 0xf3a09a, transparent: true, opacity: 0.7 });

    // --- Beine (Pivot an der Hüfte) ---
    const legGeo = new THREE.CapsuleGeometry(0.11, 0.26, 4, 10);
    const shoeGeo = new THREE.SphereGeometry(0.13, 12, 8);
    for (const [leg, x] of [[this.legL, 0.13], [this.legR, -0.13]] as const) {
      leg.position.set(x, 0.52, 0);
      const l = new THREE.Mesh(legGeo, pants);
      l.position.y = -0.22;
      const s = new THREE.Mesh(shoeGeo, shoes);
      s.scale.set(1, 0.6, 1.35);
      s.position.set(0, -0.44, 0.04);
      leg.add(l, s);
      this.object.add(leg);
    }

    // --- Oberkörper ---
    this.body.position.y = 0.52;
    this.object.add(this.body);

    this.torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.22, 4, 14), tunic);
    this.torso.position.y = 0.26;
    this.torso.scale.set(1, 1, 0.85);
    this.body.add(this.torso);

    const beltMesh = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.035, 6, 20), belt);
    beltMesh.rotation.x = Math.PI / 2;
    beltMesh.scale.set(1, 0.85, 1);
    beltMesh.position.y = 0.12;
    beltMesh.userData.noOutline = true;
    this.body.add(beltMesh);

    // --- Arme (Pivot an der Schulter) ---
    const armGeo = new THREE.CapsuleGeometry(0.075, 0.24, 4, 8);
    const handGeo = new THREE.SphereGeometry(0.085, 10, 8);
    for (const [arm, x] of [[this.armL, 0.31], [this.armR, -0.31]] as const) {
      arm.position.set(x, 0.42, 0);
      const a = new THREE.Mesh(armGeo, tunic);
      a.position.y = -0.17;
      const h = new THREE.Mesh(handGeo, skin);
      h.position.y = -0.36;
      arm.add(a, h);
      arm.rotation.z = x > 0 ? 0.12 : -0.12;
      this.body.add(arm);
    }

    // --- Kopf ---
    this.head.position.y = 0.88;
    this.body.add(this.head);
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 16), skin);
    headMesh.scale.set(1, 0.95, 0.95);
    this.head.add(headMesh);

    // Haare: Kappe hinten/oben, kleine Strähnen vorn
    const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.375, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), hair);
    hairBack.rotation.x = -0.35;
    hairBack.position.set(0, 0.02, -0.03);
    this.head.add(hairBack);
    for (const [x, rz] of [[-0.14, 0.5], [0.0, 0], [0.15, -0.5]] as const) {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.2, 6), hair);
      tuft.position.set(x, 0.24, 0.26);
      tuft.rotation.set(1.9, 0, rz);
      tuft.userData.noOutline = true;
      this.head.add(tuft);
    }

    // Weiße Kufi-Mütze
    const kufi = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), cap);
    kufi.position.y = 0.13;
    kufi.rotation.x = -0.2;
    this.head.add(kufi);

    // Gesicht: große Anime-Augen mit Glanzpunkt, Wangen, Mund
    const eyeGeo = new THREE.SphereGeometry(0.055, 10, 8);
    const shineGeo = new THREE.SphereGeometry(0.018, 6, 6);
    const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (const x of [-0.13, 0.13]) {
      const eye = new THREE.Mesh(eyeGeo, dark);
      eye.scale.set(0.85, 1.25, 0.5);
      eye.position.set(x, 0.0, 0.325);
      eye.userData.noOutline = true;
      const shine = new THREE.Mesh(shineGeo, shineMat);
      shine.position.set(0.02, 0.025, 0.04);
      eye.add(shine);
      this.eyes.push(eye);
      this.head.add(eye);

      const c = new THREE.Mesh(new THREE.CircleGeometry(0.05, 12), cheek);
      c.position.set(x * 1.45, -0.09, 0.3);
      c.rotation.y = x > 0 ? 0.45 : -0.45;
      c.userData.noOutline = true;
      this.head.add(c);
    }
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.01, 4, 10, Math.PI), dark);
    mouth.position.set(0, -0.1, 0.33);
    mouth.rotation.z = Math.PI;
    mouth.userData.noOutline = true;
    this.head.add(mouth);

    setShadows(this.object, true, false);
    addOutline(this.object, 0.028);
  }

  setOutfit(o: Outfit): void {
    const make = (key: keyof Outfit, build: () => THREE.Object3D, parent: THREE.Object3D) => {
      if (o[key] && !this.outfit[key]) {
        const obj = build();
        setShadows(obj, true, false);
        addOutline(obj, 0.022);
        parent.add(obj);
        this.outfit[key] = obj;
      }
      if (this.outfit[key]) this.outfit[key]!.visible = o[key];
    };
    make('headband', () => {
      const g = new THREE.Group();
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.045, 6, 24), toon(0xd9433f));
      band.rotation.x = Math.PI / 2 - 0.25;
      band.position.y = 0.12;
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.03), toon(0xd9433f));
      tail.position.set(0.08, 0.02, -0.36);
      tail.rotation.z = 0.4;
      g.add(band, tail);
      return g;
    }, this.head);
    make('vest', () => {
      // Hängt am Oberkörper und wächst so mit der Kraft mit. θ=0 zeigt nach +Z: die Öffnung liegt vorn.
      const geo = new THREE.CylinderGeometry(0.262, 0.27, 0.4, 16, 1, true, 0.5, Math.PI * 2 - 1.0);
      const v = new THREE.Mesh(geo, toon(Palette.goldDeep, { side: THREE.DoubleSide }));
      v.position.y = 0.02;
      return v;
    }, this.torso);
    make('cape', () => {
      this.cape = new THREE.Group();
      this.cape.position.set(0, 0.52, -0.2);
      const geo = new THREE.PlaneGeometry(0.62, 0.7, 1, 4);
      geo.translate(0, -0.35, 0);
      const c = new THREE.Mesh(geo, toon(Palette.turquoiseDark, { side: THREE.DoubleSide }));
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.05, 0.03), toon(Palette.gold));
      this.cape.add(c, trim);
      return this.cape;
    }, this.body);
  }

  setStrength(value: number): void {
    const v = THREE.MathUtils.clamp(value, 0, 1);
    this.torso.scale.set(1 + v * 0.4, 1 + v * 0.05, 0.85 + v * 0.3);
    for (const arm of [this.armL, this.armR]) {
      arm.scale.set(1 + v * 0.75, 1 + v * 0.08, 1 + v * 0.75);
      arm.position.x = Math.sign(arm.position.x) * (0.31 + v * 0.12); // breitere Schultern
    }
    for (const leg of [this.legL, this.legR]) leg.scale.set(1 + v * 0.25, 1, 1 + v * 0.25);
  }

  update(dt: number, speed: number): void {
    this.time += dt;
    this.speed = speed;
    if (this.cape) this.cape.rotation.x = 0.12 + this.speed * 0.55 + Math.sin(this.time * 6) * 0.05 * this.speed;
    this.blend = THREE.MathUtils.damp(this.blend, speed > 0.05 ? 1 : 0, 10, dt);
    this.phase += dt * (4 + speed * 7);

    const swing = Math.sin(this.phase) * 0.75 * this.blend * Math.max(speed, 0.4);
    this.legL.rotation.x = swing;
    this.legR.rotation.x = -swing;
    this.armL.rotation.x = -swing * 0.8;
    this.armR.rotation.x = swing * 0.8;

    // Wippen beim Laufen, sanftes Atmen im Stand
    const bob = Math.abs(Math.sin(this.phase)) * 0.06 * this.blend;
    const breathe = Math.sin(this.time * 2) * 0.012 * (1 - this.blend);
    this.body.position.y = 0.52 + bob + breathe;
    this.body.rotation.x = 0.08 * this.blend * speed; // leicht nach vorn lehnen
    this.head.rotation.z = Math.sin(this.phase * 0.5) * 0.04 * this.blend + Math.sin(this.time * 0.7) * 0.03 * (1 - this.blend);

    // Blinzeln
    this.blinkTimer -= dt;
    const closed = this.blinkTimer < 0.12;
    if (this.blinkTimer < 0) this.blinkTimer = 2 + Math.random() * 3;
    for (const e of this.eyes) e.scale.y = closed ? 0.15 : 1.25;
  }
}
