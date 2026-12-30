import * as THREE from 'three';
import type { WeatherCondition } from '../core/types';

/**
 * Weather particle system (tropical rain streaks) and rail adhesion multiplier.
 */
export class Weather {
  public readonly group = new THREE.Group();
  private readonly rainLines: THREE.LineSegments;
  private readonly rainCount = 900;
  private readonly positions: Float32Array;
  private condition: WeatherCondition = 'clear';

  constructor() {
    this.group.name = 'weather-fx';
    this.positions = new Float32Array(this.rainCount * 6);
    for (let i = 0; i < this.rainCount; i++) {
      const x = (Math.random() - 0.5) * 68;
      const y = Math.random() * 28;
      const z = (Math.random() - 0.5) * 68;
      const idx = i * 6;
      this.positions[idx] = x;
      this.positions[idx + 1] = y;
      this.positions[idx + 2] = z;
      this.positions[idx + 3] = x - 0.08;
      this.positions[idx + 4] = y - 1.45;
      this.positions[idx + 5] = z + 0.1;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xd0e6f5,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(geo, mat);
    this.rainLines.visible = false;
    this.group.add(this.rainLines);
  }

  public setCondition(condition: WeatherCondition): void {
    this.condition = condition;
    this.rainLines.visible = condition === 'rain';
  }

  public getCondition(): WeatherCondition {
    return this.condition;
  }

  /**
   * Wet rails during monsoon rain reduce wheel-rail adhesion and can trigger wheel slip.
   */
  public getAdhesionMultiplier(): number {
    if (this.condition === 'rain') return 0.72;
    if (this.condition === 'overcast') return 0.92;
    return 1.0;
  }

  public update(dt: number, cameraPos: THREE.Vector3): void {
    if (this.condition !== 'rain') return;
    this.group.position.set(cameraPos.x, 0, cameraPos.z);

    for (let i = 0; i < this.rainCount; i++) {
      const idx = i * 6;
      this.positions[idx + 1] -= 28 * dt;
      this.positions[idx + 4] -= 28 * dt;
      if (this.positions[idx + 1] < 0) {
        const x = (Math.random() - 0.5) * 68;
        const y = 24 + Math.random() * 8;
        const z = (Math.random() - 0.5) * 68;
        this.positions[idx] = x;
        this.positions[idx + 1] = y;
        this.positions[idx + 2] = z;
        this.positions[idx + 3] = x - 0.08;
        this.positions[idx + 4] = y - 1.45;
        this.positions[idx + 5] = z + 0.1;
      }
    }
    this.rainLines.geometry.attributes.position.needsUpdate = true;
  }
}
