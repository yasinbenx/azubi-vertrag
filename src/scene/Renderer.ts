import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { Quality } from '../core/device';
import { BLOOM_THRESHOLD } from './toon';

/** Kapselt WebGLRenderer + Post-Processing (sanfter Bloom). */
export class Renderer {
  readonly renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass | null = null;

  constructor(canvas: HTMLCanvasElement, scene: THREE.Scene, camera: THREE.PerspectiveCamera, private quality: Quality) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(quality.pixelRatio);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.9;

    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    const target = new THREE.WebGLRenderTarget(size.x, size.y, {
      type: THREE.HalfFloatType,
      samples: quality.msaaSamples,
    });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(scene, camera));

    if (quality.bloom) {
      const res = new THREE.Vector2(window.innerWidth * quality.bloomResolutionScale, window.innerHeight * quality.bloomResolutionScale);
      // Schwelle liegt über der Helligkeit sonnenbeschienener Flächen (HDR-Werte):
      // nur bewusst "überhelle" Dinge (Laternen, Funken) glühen.
      this.bloomPass = new UnrealBloomPass(res, 0.7, 0.55, BLOOM_THRESHOLD);
      this.composer.addPass(this.bloomPass);
    }
    this.composer.addPass(new OutputPass());
    this.resize();
  }

  resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.quality.pixelRatio);
    this.composer.setSize(w, h);
    this.bloomPass?.resolution.set(w * this.quality.bloomResolutionScale, h * this.quality.bloomResolutionScale);
  }

  setExposure(v: number): void {
    this.renderer.toneMappingExposure = v;
  }

  setBloomStrength(v: number): void {
    if (this.bloomPass) this.bloomPass.strength = v;
  }

  render(): void {
    this.composer.render();
  }
}
