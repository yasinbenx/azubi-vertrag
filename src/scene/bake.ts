import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { addOutline } from './toon';

/**
 * Fasst alle statischen Meshes unter `root` nach Material zusammen (wenige Draw-Calls → flüssig auf dem Handy).
 * Objekte mit `userData.dynamic = true` (inkl. Kinder) bleiben unverändert, damit sie animiert
 * oder umgefärbt werden können. Voraussetzung: `root` hängt mit Identitäts-Transform an der Szene.
 * Gibt eine Gruppe mit den zusammengefassten Meshes (inkl. Outlines) zurück.
 */
export function bakeStatic(root: THREE.Object3D, outlineThickness = 0.03): THREE.Group {
  root.updateMatrixWorld(true);
  type Bucket = { material: THREE.Material; geos: THREE.BufferGeometry[]; cast: boolean; receive: boolean; outline: boolean };
  const buckets = new Map<string, Bucket>();
  const baked: THREE.Mesh[] = [];

  const visit = (o: THREE.Object3D) => {
    if (o.userData.dynamic || o.userData.isOutline) return;
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && !Array.isArray(mesh.material)) {
      const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      for (const name of Object.keys(g.attributes)) {
        if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name);
      }
      if (!g.getAttribute('normal')) g.computeVertexNormals();
      if (!g.getAttribute('uv')) {
        g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2));
      }
      g.applyMatrix4(mesh.matrixWorld);
      const outline = !mesh.userData.noOutline;
      const key = `${mesh.material.uuid}|${mesh.castShadow}|${mesh.receiveShadow}|${outline}`;
      let b = buckets.get(key);
      if (!b) {
        b = { material: mesh.material, geos: [], cast: mesh.castShadow, receive: mesh.receiveShadow, outline };
        buckets.set(key, b);
      }
      b.geos.push(g);
      baked.push(mesh);
    }
    for (const c of o.children) visit(c);
  };
  visit(root);

  for (const m of baked) {
    // Kinder, die nicht gebacken wurden (z.B. dynamische), an den Eltern hängen statt sie zu verlieren.
    for (const c of [...m.children]) if (!c.userData.isOutline && !baked.includes(c as THREE.Mesh)) m.parent?.attach(c);
    m.removeFromParent();
  }

  const out = new THREE.Group();
  out.name = 'baked-static';
  for (const b of buckets.values()) {
    const merged = mergeGeometries(b.geos, false);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, b.material);
    mesh.castShadow = b.cast;
    mesh.receiveShadow = b.receive;
    mesh.matrixAutoUpdate = false;
    if (!b.outline) mesh.userData.noOutline = true;
    out.add(mesh);
    b.geos.forEach((g) => g.dispose());
  }
  addOutline(out, outlineThickness);
  return out;
}
