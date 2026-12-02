import * as THREE from 'three';

/** Verlaufs-Himmelskuppel. Farben sind steuerbar (Tag-Nacht-Zyklus in Meilenstein 5). */
export class Sky {
  readonly mesh: THREE.Mesh;
  readonly uniforms = {
    topColor: { value: new THREE.Color(0x7fc8e8) },
    horizonColor: { value: new THREE.Color(0xfbe3c4) },
    bottomColor: { value: new THREE.Color(0xf3e3c6) },
  };

  constructor(radius = 400) {
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 topColor; uniform vec3 horizonColor; uniform vec3 bottomColor;
        varying vec3 vDir;
        void main() {
          float h = vDir.y;
          vec3 col = h > 0.0
            ? mix(horizonColor, topColor, pow(smoothstep(0.0, 0.6, h), 0.8))
            : mix(horizonColor, bottomColor, smoothstep(0.0, -0.2, h));
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 16), mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1;
  }
}
