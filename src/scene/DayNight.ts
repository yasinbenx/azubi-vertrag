import * as THREE from 'three';
import type { PrayerSchedule } from '../game/PrayerSchedule';

/** Stimmung zu einem Zeitpunkt. Alle Farben als THREE.Color, damit sie interpoliert werden können. */
export interface Env {
  skyTop: THREE.Color;
  skyHorizon: THREE.Color;
  fog: THREE.Color;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiInt: number;
  sunColor: THREE.Color;
  sunInt: number;
  exposure: number;
  /** 0 = Tag, 1 = tiefe Nacht (Sterne, Fensterlicht, Glühwürmchen). */
  night: number;
}

type Preset = { [K in keyof Env]: Env[K] extends THREE.Color ? number : number };

const PRESETS = {
  night: { skyTop: 0x0b1433, skyHorizon: 0x26346a, fog: 0x1d2b4f, hemiSky: 0x5d73b8, hemiGround: 0x2b3050, hemiInt: 0.6, sunColor: 0xa9bcff, sunInt: 0.55, exposure: 1.0, night: 1 },
  dawn: { skyTop: 0x34437f, skyHorizon: 0xeba0a6, fog: 0x9d9ab8, hemiSky: 0xadb3e0, hemiGround: 0x8f8a9e, hemiInt: 0.82, sunColor: 0xffc4a8, sunInt: 0.65, exposure: 0.95, night: 0.55 },
  sunrise: { skyTop: 0x76a8dc, skyHorizon: 0xffc18a, fog: 0xf0c8a6, hemiSky: 0xffe0c4, hemiGround: 0xd6ad88, hemiInt: 0.95, sunColor: 0xffbf7a, sunInt: 1.25, exposure: 0.92, night: 0.12 },
  morning: { skyTop: 0x7fc8e8, skyHorizon: 0xfbe3c4, fog: 0xfbe3c4, hemiSky: 0xdff3ff, hemiGround: 0xe9c99a, hemiInt: 1.05, sunColor: 0xfff1d6, sunInt: 1.6, exposure: 0.9, night: 0 },
  noon: { skyTop: 0x6ec3ec, skyHorizon: 0xe6f2f2, fog: 0xf2ead8, hemiSky: 0xe6f6ff, hemiGround: 0xe9c99a, hemiInt: 1.1, sunColor: 0xfff8ea, sunInt: 1.8, exposure: 0.88, night: 0 },
  afternoon: { skyTop: 0x78bfe6, skyHorizon: 0xf8e2c0, fog: 0xf6e1c0, hemiSky: 0xfff0dc, hemiGround: 0xe6c495, hemiInt: 1.05, sunColor: 0xffe6b8, sunInt: 1.65, exposure: 0.9, night: 0 },
  golden: { skyTop: 0x88b0da, skyHorizon: 0xffcb85, fog: 0xf5cf9c, hemiSky: 0xffe2bf, hemiGround: 0xdcab78, hemiInt: 0.95, sunColor: 0xffb45e, sunInt: 1.5, exposure: 0.92, night: 0.02 },
  sunset: { skyTop: 0x5469aa, skyHorizon: 0xff9466, fog: 0xdcaa94, hemiSky: 0xffd0b8, hemiGround: 0xab8c82, hemiInt: 0.85, sunColor: 0xff9c68, sunInt: 1.0, exposure: 0.95, night: 0.28 },
  dusk: { skyTop: 0x1d2a5c, skyHorizon: 0x85578c, fog: 0x463f6d, hemiSky: 0x7975ba, hemiGround: 0x473d5b, hemiInt: 0.62, sunColor: 0xb4a4ff, sunInt: 0.5, exposure: 1.0, night: 0.78 },
} satisfies Record<string, Preset>;

type PresetName = keyof typeof PRESETS;

function toEnv(p: Preset): Env {
  return {
    skyTop: new THREE.Color(p.skyTop),
    skyHorizon: new THREE.Color(p.skyHorizon),
    fog: new THREE.Color(p.fog),
    hemiSky: new THREE.Color(p.hemiSky),
    hemiGround: new THREE.Color(p.hemiGround),
    hemiInt: p.hemiInt,
    sunColor: new THREE.Color(p.sunColor),
    sunInt: p.sunInt,
    exposure: p.exposure,
    night: p.night,
  };
}

const ENVS = Object.fromEntries(Object.entries(PRESETS).map(([k, v]) => [k, toEnv(v)])) as Record<PresetName, Env>;

function lerpEnv(a: Env, b: Env, t: number, out: Env): Env {
  out.skyTop.lerpColors(a.skyTop, b.skyTop, t);
  out.skyHorizon.lerpColors(a.skyHorizon, b.skyHorizon, t);
  out.fog.lerpColors(a.fog, b.fog, t);
  out.hemiSky.lerpColors(a.hemiSky, b.hemiSky, t);
  out.hemiGround.lerpColors(a.hemiGround, b.hemiGround, t);
  out.sunColor.lerpColors(a.sunColor, b.sunColor, t);
  out.hemiInt = THREE.MathUtils.lerp(a.hemiInt, b.hemiInt, t);
  out.sunInt = THREE.MathUtils.lerp(a.sunInt, b.sunInt, t);
  out.exposure = THREE.MathUtils.lerp(a.exposure, b.exposure, t);
  out.night = THREE.MathUtils.lerp(a.night, b.night, t);
  return out;
}

/**
 * Tag-Nacht-Zyklus anhand der echten Gebetszeiten:
 * Nacht → Fajr-Dämmerung → Sonnenaufgang → Mittag (Dhuhr) → Nachmittag (Asr)
 * → goldene Stunde → Sonnenuntergang (Maghrib) → Abenddämmerung → Nacht (Isha).
 */
export class DayNight {
  readonly env: Env = toEnv(PRESETS.noon);
  /** Normalisierte Richtung zur Sonne bzw. zum Mond. */
  readonly lightDir = new THREE.Vector3(0.5, 0.8, 0.3).normalize();
  /** Horizontale Sonnenposition −1 (Ost/links) … 1 (West/rechts) für den Himmelsstreifen; null nachts. */
  sunX: number | null = 0;

  private keys: Array<{ t: number; preset: PresetName }> = [];
  private keysForDay = '';

  /** Zeitquelle (überschreibbar für Vorschau/Zeitraffer). */
  now: () => Date = () => new Date();

  constructor(private schedule: PrayerSchedule) {}

  /** Nach Änderung von Ort/Methode aufrufen. */
  invalidate(): void {
    this.keysForDay = '';
  }

  private buildKeys(now: Date): void {
    const id = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
    if (id === this.keysForDay) return;
    this.keysForDay = id;
    this.keys = [];
    for (const offset of [-1, 0, 1]) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 12);
      const t = this.schedule.timesFor(d);
      const F = t.fajr.getTime();
      const SR = t.sunrise.getTime();
      const D = t.dhuhr.getTime();
      const A = t.asr.getTime();
      const M = t.maghrib.getTime();
      const I = t.isha.getTime();
      const H = 3600_000;
      this.keys.push(
        { t: F, preset: 'night' },
        { t: F + (SR - F) * 0.55, preset: 'dawn' },
        { t: SR + 0.1 * H, preset: 'sunrise' },
        { t: Math.min(SR + 1.2 * H, (SR + D) / 2), preset: 'morning' },
        { t: D, preset: 'noon' },
        { t: A, preset: 'afternoon' },
        { t: Math.max(A + 0.2 * H, M - 0.9 * H), preset: 'golden' },
        { t: M, preset: 'sunset' },
        { t: M + (I - M) * 0.5, preset: 'dusk' },
        { t: I, preset: 'night' },
      );
    }
    this.keys.sort((a, b) => a.t - b.t);
  }

  update(): Env {
    const now = this.now();
    this.buildKeys(now);
    const ms = now.getTime();
    let i = this.keys.findIndex((k) => k.t > ms);
    if (i <= 0) i = Math.max(1, i === -1 ? this.keys.length - 1 : 1);
    const a = this.keys[i - 1];
    const b = this.keys[i];
    const t = THREE.MathUtils.smoothstep(THREE.MathUtils.clamp((ms - a.t) / Math.max(1, b.t - a.t), 0, 1), 0, 1);
    lerpEnv(ENVS[a.preset], ENVS[b.preset], t, this.env);

    // Sonnenbahn von Ost (Sonnenaufgang) über Süd nach West (Maghrib)
    const times = this.schedule.timesFor(now);
    const dayT = (ms - times.sunrise.getTime()) / (times.maghrib.getTime() - times.sunrise.getTime());
    const clamped = THREE.MathUtils.clamp(dayT, 0, 1);
    const elev = THREE.MathUtils.degToRad(10 + 55 * Math.sin(Math.PI * clamped));
    const sun = new THREE.Vector3(Math.cos(Math.PI * clamped) * Math.cos(elev), Math.sin(elev), 0.55 * Math.cos(elev)).normalize();
    const moon = new THREE.Vector3(-0.45, 0.8, 0.4).normalize();
    this.lightDir.copy(sun).lerp(moon, THREE.MathUtils.smoothstep(this.env.night, 0.3, 0.9)).normalize();
    this.sunX = dayT > -0.05 && dayT < 1.05 ? -Math.cos(Math.PI * clamped) : null;
    return this.env;
  }
}

/**
 * Optionale Zeitsteuerung per URL (zum Ausprobieren):
 *   ?zeit=21:30        feste Uhrzeit
 *   ?zeitraffer=2      ein ganzer Tag in 2 Minuten
 */
export function timeSourceFromUrl(): (() => Date) | null {
  const q = new URLSearchParams(location.search);
  const fixed = q.get('zeit');
  if (fixed && /^\d{1,2}:\d{2}$/.test(fixed)) {
    const [h, m] = fixed.split(':').map(Number);
    return () => {
      const d = new Date();
      d.setHours(h, m, 0, 0);
      return d;
    };
  }
  const fast = Number(q.get('zeitraffer'));
  if (fast > 0) {
    const start = Date.now();
    const midnight = new Date();
    midnight.setHours(0, 0, 0, 0);
    const factor = (24 * 60) / fast;
    return () => new Date(midnight.getTime() + ((Date.now() - start) * factor) % 86_400_000);
  }
  return null;
}
