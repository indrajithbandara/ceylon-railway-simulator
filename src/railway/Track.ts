import * as THREE from 'three';
import type { GraphicsQuality, RouteDefinition } from '../core/types';

export interface TrackSample {
  distanceM: number;
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
  gradient: number; // rise / run
  curvature: number; // approx 1/R in m^-1
}

const WORLD_UP = new THREE.Vector3(0, 1, 0);
export const DOUBLE_TRACK_SPACING_M = 3.85;

/**
 * Generates and samples a 1,676 mm (5 ft 6 in) broad-gauge single or double railway track
 * along a smooth Catmull-Rom spline with verified station elevations.
 */
export class Track {
  public readonly route: RouteDefinition;
  public readonly gaugeM: number;
  public readonly trackCount: number;
  public readonly secondTrackOffsetM: number; // lateral offset of parallel Up line
  public readonly railTopHeightM = 0.34;
  public readonly curve: THREE.CatmullRomCurve3;
  public readonly totalLengthM: number;
  public readonly group: THREE.Group;

  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpTan = new THREE.Vector3();
  private readonly tmpTanA = new THREE.Vector3();
  private readonly tmpTanB = new THREE.Vector3();

  constructor(route: RouteDefinition) {
    this.route = route;
    this.gaugeM = route.gaugeMm / 1000; // 1.676 m
    this.trackCount = route.trackCount ?? 1;
    // Place parallel Up line on the landward side opposite oceanSide
    const landwardSign = route.oceanSide === 'right' ? -1 : 1;
    this.secondTrackOffsetM =
      this.trackCount >= 2 ? landwardSign * DOUBLE_TRACK_SPACING_M : 0;

    const pts = route.controlPoints.map((p) => new THREE.Vector3(p.x, p.y, p.z));
    this.curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.42);
    this.curve.arcLengthDivisions = Math.min(2400, Math.max(800, Math.round(pts.length * 220)));
    this.totalLengthM = this.curve.getLength();
    this.group = new THREE.Group();
    this.group.name = 'railway-track';
  }

  public getTrackLateralBounds(): { minLeft: number; maxRight: number } {
    const a = 0;
    const b = this.secondTrackOffsetM;
    return {
      minLeft: Math.min(a, b) - 1.5,
      maxRight: Math.max(a, b) + 1.5,
    };
  }

  public sampleAtDistance(distanceM: number, out?: TrackSample): TrackSample {
    const clamped = Math.min(Math.max(distanceM, 0), this.totalLengthM);
    const u = this.totalLengthM > 0 ? clamped / this.totalLengthM : 0;

    const position = out ? out.position : new THREE.Vector3();
    const tangent = out ? out.tangent : new THREE.Vector3();
    const right = out ? out.right : new THREE.Vector3();
    const up = out ? out.up : new THREE.Vector3();

    this.curve.getPointAt(u, position);
    this.curve.getTangentAt(u, tangent).normalize();

    right.crossVectors(tangent, WORLD_UP).normalize();
    up.crossVectors(right, tangent).normalize();

    const horizLen = Math.hypot(tangent.x, tangent.z);
    const gradient = horizLen > 1e-4 ? tangent.y / horizLen : 0;

    const deltaM = 10;
    const uA = Math.max(0, (clamped - deltaM) / this.totalLengthM);
    const uB = Math.min(1, (clamped + deltaM) / this.totalLengthM);
    this.curve.getTangentAt(uA, this.tmpTanA).normalize();
    this.curve.getTangentAt(uB, this.tmpTanB).normalize();
    const ds = (uB - uA) * this.totalLengthM;
    const curvature = ds > 0.1 ? this.tmpTanB.distanceTo(this.tmpTanA) / ds : 0;

    if (out) {
      out.distanceM = clamped;
      out.gradient = gradient;
      out.curvature = curvature;
      return out;
    }
    return { distanceM: clamped, position, tangent, right, up, gradient, curvature };
  }

  public buildMeshes(quality: GraphicsQuality = 'high'): THREE.Group {
    const trackOffsets =
      this.trackCount >= 2 ? [0, this.secondTrackOffsetM] : [0];

    this.buildBallastMesh();
    this.buildSleeperMesh(trackOffsets, quality);
    this.buildRailsMesh(trackOffsets, quality);

    for (const off of trackOffsets) {
      this.buildBufferStop(16, -1, off);
      this.buildBufferStop(this.totalLengthM - 16, 1, off);
    }
    return this.group;
  }

  private buildBallastMesh(): void {
    const stepM = this.totalLengthM > 6000 ? 12.0 : 4.5;
    const count = Math.ceil(this.totalLengthM / stepM) + 1;
    const bounds = this.getTrackLateralBounds();
    const leftTop = bounds.minLeft - 0.15;
    const rightTop = bounds.maxRight + 0.15;
    const leftBottom = leftTop - 1.45;
    const rightBottom = rightTop + 1.45;
    const topY = 0.14;
    const bottomY = -0.55;

    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const s = this.sampleAtDistance(0);
    for (let i = 0; i < count; i++) {
      const dist = Math.min(i * stepM, this.totalLengthM);
      this.sampleAtDistance(dist, s);

      const profile = [
        { ox: leftBottom, oy: bottomY, u: 0 },
        { ox: leftTop, oy: topY, u: 0.24 },
        { ox: rightTop, oy: topY, u: 0.76 },
        { ox: rightBottom, oy: bottomY, u: 1 },
      ];
      for (const p of profile) {
        positions.push(
          s.position.x + s.right.x * p.ox,
          s.position.y + p.oy,
          s.position.z + s.right.z * p.ox
        );
        uvs.push(p.u, dist * 0.25);
      }

      if (i < count - 1) {
        const b = i * 4;
        const n = (i + 1) * 4;
        indices.push(b + 0, b + 1, n + 0, b + 1, n + 1, n + 0);
        indices.push(b + 1, b + 2, n + 1, b + 2, n + 2, n + 1);
        indices.push(b + 2, b + 3, n + 2, b + 3, n + 3, n + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      map: this.createBallastTexture(),
      roughness: 0.96,
      metalness: 0.02,
      color: 0xffffff,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.name = 'track-ballast';
    this.group.add(mesh);
  }

  private createBallastTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#5e5a54';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 4200; i++) {
        const x = Math.random() * 256;
        const y = Math.random() * 256;
        const r = 1 + Math.random() * 2.8;
        const shade = 72 + Math.floor(Math.random() * 68);
        const warm = Math.floor(Math.random() * 14);
        ctx.fillStyle = `rgb(${shade + warm},${shade + Math.floor(warm * 0.5)},${shade - 4})`;
        ctx.fillRect(x, y, r, r);
      }
      const grad = ctx.createLinearGradient(0, 0, 256, 0);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.5, 'rgba(20,16,12,0.28)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  private buildSleeperMesh(trackOffsets: number[], quality: GraphicsQuality): void {
    // Adaptive sleeper density for long 14.21 km route on mobile
    const baseSpacing = this.totalLengthM > 6000
      ? quality === 'low' ? 1.45 : quality === 'medium' ? 1.15 : 0.92
      : quality === 'low' ? 0.95 : 0.7;

    const perTrack = Math.floor(this.totalLengthM / baseSpacing);
    const totalCount = Math.min(28000, perTrack * trackOffsets.length);
    const geo = new THREE.BoxGeometry(2.65, 0.14, 0.24);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x8b867e,
      roughness: 0.92,
      metalness: 0.05,
    });

    const inst = new THREE.InstancedMesh(geo, mat, totalCount);
    inst.receiveShadow = true;
    inst.castShadow = false;
    inst.name = 'track-sleepers';

    const dummy = new THREE.Object3D();
    const s = this.sampleAtDistance(0);
    const color = new THREE.Color();
    let idx = 0;

    for (let i = 0; i < perTrack && idx < totalCount; i++) {
      const dist = i * baseSpacing + baseSpacing * 0.5;
      this.sampleAtDistance(dist, s);
      const lookX = s.tangent.x;
      const lookY = s.tangent.y;
      const lookZ = s.tangent.z;
      for (const offset of trackOffsets) {
        if (idx >= totalCount) break;
        dummy.position.set(
          s.position.x + s.right.x * offset,
          s.position.y + 0.14,
          s.position.z + s.right.z * offset
        );
        dummy.lookAt(dummy.position.x + lookX, dummy.position.y + lookY, dummy.position.z + lookZ);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
        const jitter = 0.88 + ((i * 7 + idx) % 10) * 0.022;
        color.setRGB(0.55 * jitter, 0.52 * jitter, 0.48 * jitter);
        inst.setColorAt(idx, color);
        idx++;
      }
    }
    inst.count = idx;
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    this.group.add(inst);
  }

  private buildRailsMesh(trackOffsets: number[], quality: GraphicsQuality): void {
    const halfGauge = this.gaugeM / 2;
    const stepM = this.totalLengthM > 6000 ? 8.5 : 3.2;
    const count = Math.ceil(this.totalLengthM / stepM) + 1;

    const railProfile = [
      { ox: -0.045, oy: 0.2 },
      { ox: -0.036, oy: 0.34 },
      { ox: 0.036, oy: 0.34 },
      { ox: 0.045, oy: 0.2 },
    ];

    const mat = new THREE.MeshStandardMaterial({
      color: 0xcbd2d9,
      metalness: 0.86,
      roughness: 0.25,
    });

    for (let tIdx = 0; tIdx < trackOffsets.length; tIdx++) {
      const centerOff = trackOffsets[tIdx];
      for (const side of [-1, 1]) {
        const positions: number[] = [];
        const indices: number[] = [];
        const s = this.sampleAtDistance(0);

        for (let i = 0; i < count; i++) {
          const dist = Math.min(i * stepM, this.totalLengthM);
          this.sampleAtDistance(dist, s);
          const railOffset = centerOff + side * halfGauge;

          for (const p of railProfile) {
            positions.push(
              s.position.x + s.right.x * (railOffset + p.ox),
              s.position.y + p.oy,
              s.position.z + s.right.z * (railOffset + p.ox)
            );
          }
          if (i < count - 1) {
            const b = i * 4;
            const n = (i + 1) * 4;
            indices.push(b + 0, n + 0, b + 1, b + 1, n + 0, n + 1);
            indices.push(b + 1, n + 1, b + 2, b + 2, n + 1, n + 2);
            indices.push(b + 2, n + 2, b + 3, b + 3, n + 2, n + 3);
          }
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = false;
        mesh.receiveShadow = true;
        mesh.name = `rail-t${tIdx}-${side < 0 ? 'left' : 'right'}`;
        this.group.add(mesh);
      }
    }

    // Rail fastening clips on medium/high/ultra
    if (quality !== 'low') {
      const clipStep = this.totalLengthM > 6000 ? 3.2 : 1.4;
      const clipCount = Math.min(
        18000,
        Math.floor(this.totalLengthM / clipStep) * 2 * trackOffsets.length
      );
      const clipGeo = new THREE.BoxGeometry(0.18, 0.04, 0.22);
      const clipMat = new THREE.MeshStandardMaterial({
        color: 0x4b423b,
        roughness: 0.78,
        metalness: 0.55,
      });
      const clips = new THREE.InstancedMesh(clipGeo, clipMat, clipCount);
      const dummy = new THREE.Object3D();
      const s = this.sampleAtDistance(0);
      let idx = 0;
      for (let dist = 0.34; dist < this.totalLengthM && idx < clipCount; dist += clipStep) {
        this.sampleAtDistance(dist, s);
        for (const tOff of trackOffsets) {
          for (const side of [-1, 1]) {
            if (idx >= clipCount) break;
            this.tmpPos.copy(s.position).addScaledVector(s.right, tOff + side * halfGauge);
            dummy.position.set(this.tmpPos.x, this.tmpPos.y + 0.21, this.tmpPos.z);
            dummy.lookAt(
              dummy.position.x + s.tangent.x,
              dummy.position.y + s.tangent.y,
              dummy.position.z + s.tangent.z
            );
            dummy.updateMatrix();
            clips.setMatrixAt(idx++, dummy.matrix);
          }
        }
      }
      clips.count = idx;
      clips.instanceMatrix.needsUpdate = true;
      this.group.add(clips);
    }
  }

  private buildBufferStop(distanceM: number, facing: 1 | -1, trackOffset: number): void {
    const s = this.sampleAtDistance(distanceM);
    const stop = new THREE.Group();
    stop.position.copy(s.position).addScaledVector(s.right, trackOffset);
    this.tmpTan.copy(s.tangent).multiplyScalar(-facing);
    stop.lookAt(
      stop.position.x + this.tmpTan.x,
      stop.position.y + this.tmpTan.y,
      stop.position.z + this.tmpTan.z
    );

    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x3b424c,
      metalness: 0.7,
      roughness: 0.45,
    });
    const beamMat = new THREE.MeshStandardMaterial({
      color: 0xc92a2a,
      roughness: 0.55,
      metalness: 0.2,
    });
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xff3b30,
      emissive: 0xff2218,
      emissiveIntensity: 1.5,
    });

    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.36, 0.26), beamMat);
    beam.position.set(0, 1.08, 0);
    beam.castShadow = true;
    stop.add(beam);

    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 0.16), steelMat);
      leg.position.set(side * (this.gaugeM / 2), 0.75, 0.32);
      leg.rotation.x = -0.52;
      stop.add(leg);

      const front = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.0, 0.16), steelMat);
      front.position.set(side * (this.gaugeM / 2), 0.68, -0.18);
      front.rotation.x = 0.26;
      stop.add(front);
    }

    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), lampMat);
    lamp.position.set(0, 1.4, 0.08);
    stop.add(lamp);

    this.group.add(stop);
  }
}
