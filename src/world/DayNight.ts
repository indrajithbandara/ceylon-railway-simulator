import * as THREE from 'three';
import type { GraphicsQuality, WeatherCondition } from '../core/types';

/**
 * Controls the tropical Sri Lankan sky dome, sun light, hemisphere bounce light,
 * fog density, and dynamic shadows across time-of-day (0..24h) and weather.
 */
export class DayNight {
  public readonly sunLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly skyMesh: THREE.Mesh;

  private readonly scene: THREE.Scene;
  private readonly skyMat: THREE.ShaderMaterial;
  private readonly fog: THREE.FogExp2;
  private readonly sunDisc: THREE.Mesh;
  private shadowEnabled = true;

  constructor(scene: THREE.Scene, quality: GraphicsQuality) {
    this.scene = scene;

    // Gradient shader sky dome
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x2d7cc2) },
        horizonColor: { value: new THREE.Color(0xbadff2) },
        sunDir: { value: new THREE.Vector3(0.4, 0.5, -0.6).normalize() },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        uniform vec3 sunDir;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y * 1.15 + 0.08, 0.0, 1.0);
          vec3 col = mix(horizonColor, topColor, pow(h, 0.65));
          float sunAmt = max(dot(dir, sunDir), 0.0);
          col += vec3(1.0, 0.88, 0.64) * pow(sunAmt, 36.0) * 0.45;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(2800, 24, 16), this.skyMat);
    this.skyMesh.name = 'sky-dome';
    scene.add(this.skyMesh);

    this.sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(34, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xfff3cb })
    );
    scene.add(this.sunDisc);

    this.hemiLight = new THREE.HemisphereLight(0xc2e2f7, 0x4b5c3e, 0.85);
    scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.3);
    this.sunLight.position.set(120, 160, 80);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.camera.near = 20;
    this.sunLight.shadow.camera.far = 420;
    this.sunLight.shadow.camera.left = -95;
    this.sunLight.shadow.camera.right = 95;
    this.sunLight.shadow.camera.top = 95;
    this.sunLight.shadow.camera.bottom = -95;
    this.sunLight.shadow.bias = -0.0005;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    this.fog = new THREE.FogExp2(0xc4dde8, 0.00085);
    scene.fog = this.fog;

    this.applyQuality(quality);
    this.update(10.5, 'clear', new THREE.Vector3());
  }

  public applyQuality(quality: GraphicsQuality): void {
    this.shadowEnabled = quality !== 'low';
    this.sunLight.castShadow = this.shadowEnabled;
    const mapSize =
      quality === 'ultra' ? 2048 : quality === 'high' ? 1536 : quality === 'medium' ? 1024 : 512;
    if (this.sunLight.shadow.mapSize.x !== mapSize) {
      this.sunLight.shadow.mapSize.set(mapSize, mapSize);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
  }

  public update(
    timeHours: number,
    weather: WeatherCondition,
    focusPos: THREE.Vector3
  ): void {
    // Solar elevation curve (sunrise ~6:00, zenith ~12:15, sunset ~18:30)
    const phase = ((timeHours - 6.0) / 12.5) * Math.PI;
    const elevation = Math.sin(phase);
    const azimuth = Math.cos(phase);

    const sunDir = new THREE.Vector3(-azimuth * 0.72, Math.max(-0.25, elevation), -0.45).normalize();

    this.skyMesh.position.copy(focusPos);
    this.sunDisc.position.copy(focusPos).addScaledVector(sunDir, 2200);
    this.sunDisc.visible = elevation > 0.02 && weather === 'clear';
    this.skyMat.uniforms.sunDir.value.copy(sunDir);

    // Keep shadow frustum centered on train
    this.sunLight.position.copy(focusPos).addScaledVector(sunDir, 150);
    this.sunLight.target.position.copy(focusPos);

    const dayFactor = THREE.MathUtils.clamp((elevation + 0.08) / 0.5, 0, 1);
    const goldenFactor = THREE.MathUtils.clamp(1 - Math.abs(elevation - 0.14) / 0.3, 0, 1) * (elevation > -0.1 ? 1 : 0);

    const topDay = new THREE.Color(0x2878be);
    const topNight = new THREE.Color(0x0b1626);
    const horDay = new THREE.Color(0xc5e3f2);
    const horGolden = new THREE.Color(0xf2a86f);
    const horNight = new THREE.Color(0x132238);

    const top = topNight.clone().lerp(topDay, dayFactor);
    const horizon = horNight.clone().lerp(horDay, dayFactor).lerp(horGolden, goldenFactor * 0.72);

    if (weather === 'overcast') {
      top.lerp(new THREE.Color(0x6e7d8a), 0.72);
      horizon.lerp(new THREE.Color(0xa6b2bc), 0.72);
    } else if (weather === 'rain') {
      top.lerp(new THREE.Color(0x3f4c59), 0.85);
      horizon.lerp(new THREE.Color(0x707e8a), 0.85);
    }

    this.skyMat.uniforms.topColor.value.copy(top);
    this.skyMat.uniforms.horizonColor.value.copy(horizon);
    this.fog.color.copy(horizon);
    this.fog.density =
      weather === 'rain' ? 0.0028 : weather === 'overcast' ? 0.00145 : 0.00072;

    const weatherLightScale = weather === 'rain' ? 0.42 : weather === 'overcast' ? 0.62 : 1.0;
    this.sunLight.intensity = THREE.MathUtils.lerp(0.12, 2.35, dayFactor) * weatherLightScale;
    this.sunLight.color
      .setHex(0xfff1d6)
      .lerp(new THREE.Color(0xffb470), goldenFactor * 0.78)
      .lerp(new THREE.Color(0x7ea0c9), 1 - dayFactor);

    this.hemiLight.intensity = THREE.MathUtils.lerp(0.32, 1.18, dayFactor) * (weather === 'rain' ? 0.78 : 1.0);
    this.hemiLight.color.copy(horizon);
    this.hemiLight.groundColor.setHex(0x6d7d59);
    this.scene.background = horizon;
  }
}
