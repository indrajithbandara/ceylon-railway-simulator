import * as THREE from 'three';
import type { GraphicsQuality } from './types';

export class SceneManager {
  public readonly scene: THREE.Scene;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly container: HTMLElement;

  constructor(container: HTMLElement, quality: GraphicsQuality) {
    this.container = container;
    this.scene = new THREE.Scene();

    this.renderer = new THREE.WebGLRenderer({
      antialias: quality !== 'low',
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.id = 'sim-canvas';
    this.renderer.domElement.setAttribute('aria-label', '3D Railway Simulation Viewport');

    this.applyQuality(quality);
    this.resize();
    container.appendChild(this.renderer.domElement);
  }

  public applyQuality(quality: GraphicsQuality): void {
    const rawDpr = window.devicePixelRatio || 1;
    const isMobile = window.matchMedia('(pointer: coarse)').matches;
    const dprCap =
      quality === 'ultra'
        ? Math.min(rawDpr, 2.0)
        : quality === 'high'
          ? Math.min(rawDpr, isMobile ? 1.5 : 1.75)
          : quality === 'medium'
            ? Math.min(rawDpr, 1.25)
            : 0.9;

    this.renderer.setPixelRatio(dprCap);
    this.renderer.shadowMap.enabled = quality !== 'low';
  }

  public resize(): { width: number; height: number } {
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.renderer.setSize(width, height, false);
    return { width, height };
  }

  public render(camera: THREE.Camera): void {
    this.renderer.render(this.scene, camera);
  }

  public dispose(): void {
    this.renderer.dispose();
  }
}
