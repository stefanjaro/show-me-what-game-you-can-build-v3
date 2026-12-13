import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp } from './util.js';

export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    this.isMobile = isMobile;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isMobile,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.28;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.maxPixelRatio = isMobile ? 2 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.maxPixelRatio));

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, 1, 0.1, 400);
    this.camera.position.set(0, 6, 12);

    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.55, 0.72, 0.82);
    this.composer.addPass(this.bloom);
    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    this.usePost = true;
    this.quality = isMobile ? 0.75 : 1.0;
    this.resize();

    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    window.addEventListener('orientationchange', this._onResize);
  }

  setQuality(q) {
    this.quality = clamp(q, 0.4, 1);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.maxPixelRatio) * this.quality);
    this.resize();
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    // portrait screens: widen the lens a little and pull the camera back
    const portrait = Math.max(0, Math.min(1, (1 - this.camera.aspect) / 0.55));
    this.camDistScale = 1 + portrait * 0.3;
    this.fovBoost = portrait * 18;
    const base = this.camera.userData?.baseFov || this.camera.fov;
    this.camera.fov = base + this.fovBoost;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloom.setSize(w, h);
  }

  /** per-chapter look: 'aces' for moody scenes, 'linear' for flat cartoon colour */
  setLook(mode = 'aces', exposure = 1.15) {
    this.renderer.toneMapping = mode === 'linear' ? THREE.LinearToneMapping : THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = exposure;
  }

  setScene(scene, camera) {
    this.scene = scene;
    if (camera) this.camera = camera;
    this.renderPass.scene = scene;
    this.renderPass.camera = this.camera;
    this.resize();
  }

  render(dt = 0.016) {
    // adaptive quality: drop post-processing / resolution on weak hardware
    if (this.adaptive !== false) {
      this._acc = (this._acc || 0) + dt;
      this._frames = (this._frames || 0) + 1;
      if (this._acc > 1.6) {
        const fps = this._frames / this._acc;
        if (fps < 22 && this.usePost) {
          this.usePost = false;
          this.setQuality(Math.min(this.quality, 0.8));
        } else if (fps < 40 && this.quality > 0.72) {
          this.setQuality(0.72);
        }
        this._acc = 0; this._frames = 0;
      }
    }
    if (this.usePost) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('orientationchange', this._onResize);
    this.composer.dispose?.();
    this.renderer.dispose();
  }
}

/** soft three point light rig used by most chapters */
export function rig(scene, opts = {}) {
  const g = new THREE.Group();
  const hemi = new THREE.HemisphereLight(opts.sky ?? 0x9fb6ff, opts.ground ?? 0x3a2a4a, opts.hemi ?? 0.75);
  g.add(hemi);
  const key = new THREE.DirectionalLight(opts.key ?? 0xffffff, opts.keyI ?? 1.5);
  key.position.set(opts.kx ?? 8, opts.ky ?? 14, opts.kz ?? 7);
  if (opts.shadows !== false) {
    key.castShadow = true;
    key.shadow.mapSize.set(opts.shadowSize ?? 1024, opts.shadowSize ?? 1024);
    const d = opts.shadowSpan ?? 28;
    key.shadow.camera.left = -d; key.shadow.camera.right = d;
    key.shadow.camera.top = d; key.shadow.camera.bottom = -d;
    key.shadow.camera.near = 1; key.shadow.camera.far = 90;
    key.shadow.bias = -0.0009;
    key.shadow.normalBias = 0.03;
  }
  g.add(key);
  const fill = new THREE.DirectionalLight(opts.fill ?? 0x9ad8ff, opts.fillI ?? 0.45);
  fill.position.set(-9, 6, -6);
  g.add(fill);
  const rim = new THREE.DirectionalLight(opts.rim ?? 0xff7ad8, opts.rimI ?? 0.35);
  rim.position.set(-4, 8, -12);
  g.add(rim);
  scene.add(g);
  return { group: g, hemi, key, fill, rim };
}

/** dispose an object's geometry/material resources */
export function disposeObject(root) {
  root.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    const m = o.material;
    if (!m) return;
    const mats = Array.isArray(m) ? m : [m];
    for (const mm of mats) {
      for (const k in mm) {
        const v = mm[k];
        if (v && v.isTexture) v.dispose();
      }
      mm.dispose();
    }
  });
}
