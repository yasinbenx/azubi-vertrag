import * as THREE from 'three';
import { Location } from './Location';
import { Palette } from '../palette';
import { addOutline, GLOW_INTENSITY, toon } from '../toon';
import { Motes } from '../effects/Motes';
import { createHalo } from '../effects/glowTexture';
import { archOpening, box, cyl, finial, mesh, onionDome, starGeometry } from '../architecture';
import { createLantern, setLanternLit } from '../props';
import { PRAYERS } from '../../data/habits';

/**
 * Moschee in der Dorfmitte mit Arkade aus fünf Bögen.
 * Vor jedem Bogen steht eine Laterne = ein tägliches Gebet.
 * Davor ein Innenhof mit Waschbrunnen.
 */
export class Mosque extends Location {
  readonly lanterns: THREE.Group[] = [];
  private water!: THREE.Mesh;
  private spout!: THREE.Mesh;
  /** Effekt "alle 5 Gebete": goldener Kuppelring, Lichthof, aufsteigende Funken. */
  readonly motes = new Motes(new THREE.Vector3(0, 0.5, -3), 9, 10, 80);
  private ring!: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private halo!: THREE.Sprite;
  private dome!: THREE.Mesh;
  private allPrayers = false;
  private celebrate = 0;

  constructor() {
    super('mosque', 'Moschee', 0, 0, 0, 10);
    const r = this.root;
    const beige = toon(Palette.beige);
    const sand = toon(Palette.sand);
    const gold = toon(Palette.gold);

    // --- Gebetshalle ---
    const hz = -7; // Mittelpunkt der Halle
    const hallY = 0.4;
    const hallH = 4.4;
    r.add(mesh(box(17.4, 0.4, 9.6), sand, 0, 0.2, hz));
    r.add(mesh(box(16, hallH, 8), beige, 0, hallY + hallH / 2, hz));
    r.add(mesh(box(16.3, 0.25, 8.3), gold, 0, hallY + hallH - 0.25, hz));
    r.add(mesh(box(16.6, 0.45, 8.6), beige, 0, hallY + hallH + 0.2, hz));
    const roofY = hallY + hallH + 0.42;
    for (let x = -7.6; x <= 7.7; x += 1.27) {
      r.add(mesh(box(0.5, 0.45, 0.3), beige, x, roofY + 0.2, hz + 4.12));
    }

    // Arkade: fünf Bögen, mittlerer als Eingang
    const xs = [-6, -3, 0, 3, 6];
    for (const x of xs) {
      const main = x === 0;
      const a = archOpening(main ? 2.1 : 1.7, main ? 3.1 : 2.6, main ? Palette.gold : Palette.turquoise);
      a.position.set(x, hallY, hz + 4.005);
      r.add(a);
    }
    const star = new THREE.Mesh(starGeometry(8, 0.34, 0.24), gold);
    star.position.set(0, hallY + 3.75, hz + 4.02);
    star.userData.noOutline = true;
    r.add(star);
    // Fensterreihe an der Seite (Muster aus kleinen Bögen)
    for (const side of [-1, 1]) {
      for (const z of [-9.5, -7, -4.5]) {
        const w = archOpening(0.7, 1.4, Palette.turquoise);
        w.position.set(side * 8.005, 2.0, z);
        w.rotation.y = side * Math.PI / 2;
        r.add(w);
      }
    }

    // --- Hauptkuppel ---
    r.add(mesh(cyl(3.1, 3.1, 1.3, 24), beige, 0, roofY + 0.65, hz));
    r.add(mesh(cyl(3.25, 3.25, 0.2, 24), gold, 0, roofY + 1.35, hz));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const w = archOpening(0.45, 0.8, Palette.turquoise, 0x2f3d6b, 0.08);
      w.position.set(Math.sin(a) * 3.11, roofY + 0.2, hz + Math.cos(a) * 3.11);
      w.rotation.y = a;
      r.add(w);
    }
    const dome = onionDome(3.0, Palette.turquoise);
    dome.position.set(0, roofY + 1.45, hz);
    dome.userData.dynamic = true; // Belohnung "Goldene Kuppel" tauscht das Material
    addOutline(dome, 0.03);
    this.dome = dome;
    r.add(dome);
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(3.28, 0.09, 6, 40), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    this.ring.rotation.x = Math.PI / 2;
    this.ring.position.set(0, roofY + 1.47, hz);
    this.ring.userData.dynamic = true;
    r.add(this.ring);
    this.halo = createHalo(0xffd27a, 7);
    this.halo.position.set(0, roofY + 5.6, hz);
    r.add(this.halo, this.motes.points);
    const top = finial(2.2);
    top.position.set(0, roofY + 1.45 + 3.85, hz);
    r.add(top);

    // Kleine Eckkuppeln
    for (const x of [-6.6, 6.6]) {
      r.add(mesh(cyl(1, 1, 0.6, 16), beige, x, roofY + 0.3, hz + 2.6));
      const d = onionDome(0.95, Palette.turquoise);
      d.position.set(x, roofY + 0.6, hz + 2.6);
      r.add(d);
      const f = finial(0.9);
      f.position.set(x, roofY + 0.6 + 1.2, hz + 2.6);
      r.add(f);
    }

    // --- Minarett ---
    const mx = 9.6;
    const mz = -10.4;
    r.add(mesh(box(2.3, 1.2, 2.3), beige, mx, 0.6, mz));
    r.add(mesh(cyl(0.85, 0.95, 6.6, 16), beige, mx, 1.2 + 3.3, mz));
    r.add(mesh(cyl(0.92, 0.92, 0.25, 16), toon(Palette.turquoise), mx, 3.4, mz));
    r.add(mesh(cyl(0.92, 0.92, 0.25, 16), toon(Palette.turquoise), mx, 5.6, mz));
    r.add(mesh(cyl(1.35, 1.0, 0.4, 16), gold, mx, 8.0, mz));
    r.add(mesh(cyl(0.65, 0.7, 2.2, 16), beige, mx, 9.3, mz));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const w = archOpening(0.3, 0.6, Palette.turquoise, 0x2f3d6b, 0.06);
      w.position.set(mx + Math.sin(a) * 0.66, 8.9, mz + Math.cos(a) * 0.66);
      w.rotation.y = a;
      r.add(w);
    }
    r.add(mesh(cyl(0.85, 0.85, 0.15, 16), gold, mx, 10.45, mz));
    const md = onionDome(0.75, Palette.turquoise);
    md.position.set(mx, 10.5, mz);
    r.add(md);
    const mf = finial(1.1);
    mf.position.set(mx, 10.5 + 0.97, mz);
    r.add(mf);

    this.addBoxCollider(0, hz, 17.4, 9.6);
    this.addCircleCollider(mx, mz, 1.65);

    // --- Gebets-Laternen ---
    xs.forEach((x, i) => {
      const lantern = createLantern();
      lantern.position.set(x, 0, -1.6);
      setLanternLit(lantern, false);
      r.add(lantern);
      this.lanterns.push(lantern);
      this.addCircleCollider(x, -1.6, 0.3);
      const prayer = PRAYERS[i];
      if (prayer) this.addInteractable(prayer.id, prayer.actionLabel, x, -1.6, 1.9, 3.0);
    });

    this.buildCourtyard();
  }

  /** Platz mit Sternmosaik und achteckigem Brunnen. */
  private buildCourtyard(): void {
    const r = this.root;
    const cz = 4.5;
    const plaza = new THREE.Mesh(new THREE.CircleGeometry(10.5, 48), toon(Palette.sand));
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.set(0, 0.01, 1.5);
    plaza.receiveShadow = true;
    plaza.userData.noOutline = true;
    r.add(plaza);

    const layers: Array<[THREE.BufferGeometry, number, number]> = [
      [starGeometry(8, 4.6, 3.5), Palette.turquoise, 0.02],
      [starGeometry(8, 3.5, 2.8), Palette.beige, 0.025],
      [new THREE.CircleGeometry(2.7, 32), Palette.gold, 0.03],
    ];
    for (const [geo, color, y] of layers) {
      const m = new THREE.Mesh(geo, toon(color));
      m.rotation.x = -Math.PI / 2;
      m.position.set(0, y, cz);
      m.receiveShadow = true;
      m.userData.noOutline = true;
      r.add(m);
    }

    // Brunnen
    const beige = toon(Palette.beige);
    r.add(mesh(cyl(2.0, 2.2, 0.7, 8), beige, 0, 0.35, cz));
    const rim = mesh(new THREE.TorusGeometry(2.03, 0.13, 6, 8), toon(Palette.turquoise), 0, 0.72, cz);
    rim.rotation.set(Math.PI / 2, 0, Math.PI / 8);
    r.add(rim);
    r.add(mesh(cyl(0.28, 0.36, 1.3, 8), beige, 0, 0.95, cz));
    // Offene Schale: doppelseitig und ohne Outline (sonst sieht man die Hülle von innen)
    const bowl = mesh(
      new THREE.SphereGeometry(0.7, 14, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      toon(Palette.turquoise, { side: THREE.DoubleSide }),
      0, 1.72, cz,
    );
    bowl.userData.noOutline = true;
    r.add(bowl);
    const bowlRim = mesh(new THREE.TorusGeometry(0.7, 0.05, 6, 16), toon(Palette.gold), 0, 1.72, cz);
    bowlRim.rotation.x = Math.PI / 2;
    bowlRim.userData.noOutline = true;
    r.add(bowlRim);

    const waterMat = toon(Palette.water, { emissive: 0x2a6f80, emissiveIntensity: 0.25 });
    this.water = mesh(cyl(1.95, 1.95, 0.06, 8), waterMat, 0, 0.7, cz);
    this.water.rotation.y = Math.PI / 8;
    const bowlWater = mesh(cyl(0.62, 0.62, 0.04, 14), waterMat, 0, 1.66, cz);
    bowlWater.userData.noOutline = true;
    r.add(bowlWater);
    this.water.userData.dynamic = true;
    this.water.userData.noOutline = true;
    r.add(this.water);
    this.spout = mesh(new THREE.SphereGeometry(0.2, 10, 8), waterMat, 0, 1.78, cz);
    this.spout.userData.dynamic = true;
    addOutline(this.spout, 0.02);
    r.add(this.spout);

    this.addCircleCollider(0, cz, 2.25);
  }

  /** Zustand einer Gebets-Laterne (an/aus, Staub nach verpassten Tagen). */
  setPrayerState(index: number, lit: boolean, dust: number): void {
    const l = this.lanterns[index];
    if (l) setLanternLit(l, lit, dust);
  }

  setGoldDome(on: boolean): void {
    this.dome.material = on ? toon(Palette.gold, { emissive: 0x7a5410, emissiveIntensity: 0.35 }) : toon(Palette.turquoise);
  }

  /** Besonderer Effekt, wenn alle 5 Gebete des Tages erledigt sind. */
  setAllPrayers(on: boolean): void {
    if (on && !this.allPrayers) this.celebrate = 1; // kurzer Aufleucht-Moment
    this.allPrayers = on;
    this.motes.target = on ? 1 : 0;
  }

  update(dt: number, time: number): void {
    this.motes.update(dt, time);
    this.celebrate = Math.max(0, this.celebrate - dt * 0.5);
    const on = this.allPrayers ? 1 : 0;
    const pulse = 0.5 + 0.5 * Math.sin(time * 2);
    this.ring.material.color
      .set(Palette.gold)
      .multiplyScalar(0.85 + on * (GLOW_INTENSITY * 0.6 + pulse * 0.8) + this.celebrate * 4);
    this.halo.material.opacity = THREE.MathUtils.damp(this.halo.material.opacity, on * (0.45 + pulse * 0.15) + this.celebrate * 0.5, 3, dt);
    if (this.allPrayers) {
      this.lanterns.forEach((l, i) => setLanternLit(l, true, 0, 1 + 0.25 * Math.sin(time * 2.4 + i * 0.8) + this.celebrate));
    }

    this.water.position.y = 0.7 + Math.sin(time * 1.5) * 0.012;
    const s = 1 + Math.sin(time * 4) * 0.08;
    this.spout.scale.set(s, 1 / s, s);
  }
}
