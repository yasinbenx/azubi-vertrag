import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Palette } from './palette';

/**
 * Toon-Helfer: gestufte Beleuchtung (Gradient-Map) + "Inverted Hull"-Outline.
 * Die Inverted-Hull-Technik ist günstig auf Mobilgeräten und funktioniert mit Bloom.
 */

/** Alles mit Leuchtdichte darüber erzeugt Bloom (HDR). Leuchtende Materialien nutzen GLOW_INTENSITY. */
export const BLOOM_THRESHOLD = 2.6;
export const GLOW_INTENSITY = 5;

let gradientMap: THREE.DataTexture | null = null;

/** 4-stufige, weiche Toon-Rampe (Ghibli-artig: helle Schatten, nicht zu hart). */
export function getGradientMap(): THREE.DataTexture {
  if (gradientMap) return gradientMap;
  const steps = [110, 170, 225, 255];
  const data = new Uint8Array(steps.length * 4);
  steps.forEach((v, i) => data.set([v, v, v, 255], i * 4));
  gradientMap = new THREE.DataTexture(data, steps.length, 1, THREE.RGBAFormat);
  gradientMap.minFilter = THREE.NearestFilter;
  gradientMap.magFilter = THREE.NearestFilter;
  gradientMap.generateMipmaps = false;
  gradientMap.needsUpdate = true;
  return gradientMap;
}

const materialCache = new Map<string, THREE.MeshToonMaterial>();

export interface ToonOptions {
  emissive?: number;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
}

/** Liefert ein (gecachtes) Toon-Material. Ohne Optionen wird es geteilt, um Draw-State zu sparen. */
export function toon(color: number, opts?: ToonOptions): THREE.MeshToonMaterial {
  const key = opts ? '' : `c${color}`;
  if (key && materialCache.has(key)) return materialCache.get(key)!;
  const mat = new THREE.MeshToonMaterial({
    color,
    gradientMap: getGradientMap(),
    emissive: opts?.emissive ?? 0x000000,
    emissiveIntensity: opts?.emissiveIntensity ?? 1,
    transparent: opts?.transparent ?? false,
    opacity: opts?.opacity ?? 1,
    side: opts?.side ?? THREE.FrontSide,
  });
  if (key) materialCache.set(key, mat);
  return mat;
}

const outlineMaterials = new Map<number, THREE.MeshBasicMaterial>();

/** Outline-Material: Rückseiten, entlang der Normalen aufgeblasen. Dicke in Objekt-Einheiten. */
function getOutlineMaterial(thickness: number): THREE.MeshBasicMaterial {
  const key = Math.round(thickness * 1000);
  const cached = outlineMaterials.get(key);
  if (cached) return cached;
  const mat = new THREE.MeshBasicMaterial({ color: Palette.outline, side: THREE.BackSide });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uThickness = { value: thickness };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uThickness;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(normal) * uThickness;');
  };
  mat.customProgramCacheKey = () => `outline-${key}`;
  outlineMaterials.set(key, mat);
  return mat;
}

const outlineGeometries = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();

/**
 * Outline-Geometrie mit geglätteten Normalen: Ecken (z.B. bei Boxen) bekommen gemittelte
 * Normalen, sodass die aufgeblasene Hülle keine Lücken an Kanten hat.
 */
function getOutlineGeometry(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const cached = outlineGeometries.get(source);
  if (cached) return cached;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', source.getAttribute('position'));
  if (source.index) g.setIndex(source.index);
  const merged = mergeVertices(g, 1e-3);
  merged.computeVertexNormals();
  outlineGeometries.set(source, merged);
  return merged;
}

/**
 * Fügt allen Meshes eines Objekts eine Outline hinzu.
 * Die Dicke wird durch die Welt-Skalierung geteilt, damit Linien überall ähnlich breit wirken.
 * Meshes mit `userData.noOutline` (z.B. flache Deko) werden übersprungen.
 */
export function addOutline(root: THREE.Object3D, thickness = 0.035): void {
  root.updateWorldMatrix(true, true);
  const targets: THREE.Mesh[] = [];
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && !o.userData.isOutline && !o.userData.noOutline) targets.push(o as THREE.Mesh);
  });
  const scale = new THREE.Vector3();
  for (const mesh of targets) {
    mesh.getWorldScale(scale);
    const s = Math.max(1e-3, (scale.x + scale.y + scale.z) / 3);
    const outline = new THREE.Mesh(getOutlineGeometry(mesh.geometry), getOutlineMaterial(thickness / s));
    outline.userData.isOutline = true;
    outline.castShadow = false;
    outline.receiveShadow = false;
    outline.raycast = () => {};
    mesh.add(outline);
  }
}

/** Setzt Schatten-Flags für alle (Nicht-Outline-)Meshes. */
export function setShadows(root: THREE.Object3D, cast = true, receive = true): void {
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && !o.userData.isOutline) {
      o.castShadow = cast;
      o.receiveShadow = receive;
    }
  });
}
