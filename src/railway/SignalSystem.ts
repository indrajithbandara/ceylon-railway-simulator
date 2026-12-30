import * as THREE from 'three';
import type { SignalAspect, SignalDef } from '../core/types';
import type { Track } from './Track';

interface SignalRuntime {
  def: SignalDef;
  aspect: SignalAspect;
  passed: boolean;
  greenMesh: THREE.Mesh;
  yellowMesh: THREE.Mesh;
  redMesh: THREE.Mesh;
}

const ASPECT_COLORS = {
  clear: { on: 0x35e06a, emissive: 0x1ee858 },
  caution: { on: 0xffc633, emissive: 0xffb300 },
  stop: { on: 0xff3b30, emissive: 0xff2216 },
  off: { on: 0x1c1f24, emissive: 0x000000 },
} as const;

/**
 * 3-Aspect colour-light railway signalling system (Clear / Caution / Stop)
 * with steel masts, visored optical heads, and speed restriction signboards.
 * Note: Specific SLR operating rules and lock-and-block interlocking are
 * planned for Phase 3 after authoritative reference verification.
 */
export class SignalSystem {
  public readonly group = new THREE.Group();
  private readonly signals: SignalRuntime[] = [];
  private spadCount = 0;
  private lastTrainDist = 0;
  private cycleTimer = 0;

  constructor(track: Track) {
    this.group.name = 'signal-system';
    for (const def of track.route.signals) {
      this.buildSignal(track, def);
    }
    this.buildSpeedRestrictionBoards(track);
    this.buildWhistleBoards(track);
  }

  private buildSignal(track: Track, def: SignalDef): void {
    const s = track.sampleAtDistance(def.distanceM);
    const bounds = track.getTrackLateralBounds();
    const sigGroup = new THREE.Group();
    // Place on left side of corridor clearing single or double tracks
    sigGroup.position
      .copy(s.position)
      .addScaledVector(s.right, bounds.minLeft - 1.25);
    sigGroup.lookAt(
      sigGroup.position.x - s.tangent.x,
      sigGroup.position.y,
      sigGroup.position.z - s.tangent.z
    );

    const mastMat = new THREE.MeshStandardMaterial({
      color: 0xb6bec6,
      metalness: 0.65,
      roughness: 0.4,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x1d2126,
      metalness: 0.4,
      roughness: 0.6,
    });

    // Concrete base plinth
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.45, 0.55),
      new THREE.MeshStandardMaterial({ color: 0x7a7873, roughness: 0.9 })
    );
    base.position.y = 0.22;
    base.castShadow = true;
    sigGroup.add(base);

    // Tubular steel mast
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 4.9, 10), mastMat);
    mast.position.y = 2.65;
    mast.castShadow = true;
    sigGroup.add(mast);

    // Relay cabinet box near base
    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.34), mastMat);
    cabinet.position.set(0.28, 0.85, 0);
    sigGroup.add(cabinet);

    // Signal head housing + white border plate
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.56, 0.32), darkMat);
    housing.position.set(0, 4.8, 0.12);
    housing.castShadow = true;
    sigGroup.add(housing);

    const border = new THREE.Mesh(
      new THREE.BoxGeometry(0.66, 1.66, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xe6e8eb, roughness: 0.5 })
    );
    border.position.set(0, 4.8, 0.24);
    sigGroup.add(border);

    // 3 lenses: top Green, middle Yellow, bottom Red
    const makeLens = (yOffset: number) => {
      const mat = new THREE.MeshStandardMaterial({
        color: ASPECT_COLORS.off.on,
        emissive: ASPECT_COLORS.off.emissive,
        emissiveIntensity: 0,
        roughness: 0.2,
      });
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.16, 16), mat);
      lens.position.set(0, yOffset, 0.295);
      sigGroup.add(lens);

      const hood = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 0.24, 14, 1, true, 0, Math.PI),
        darkMat
      );
      hood.rotation.z = Math.PI / 2;
      hood.rotation.y = Math.PI / 2;
      hood.position.set(0, yOffset + 0.03, 0.38);
      sigGroup.add(hood);
      return lens;
    };

    const greenMesh = makeLens(5.26);
    const yellowMesh = makeLens(4.8);
    const redMesh = makeLens(4.34);

    // ID plate canvas
    const plateCanvas = document.createElement('canvas');
    plateCanvas.width = 128;
    plateCanvas.height = 48;
    const ctx = plateCanvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#f8f9fa';
      ctx.fillRect(0, 0, 128, 48);
      ctx.strokeStyle = '#1d2126';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, 124, 44);
      ctx.fillStyle = '#111417';
      ctx.font = 'bold 26px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(def.label, 64, 25);
    }
    const plateTex = new THREE.CanvasTexture(plateCanvas);
    plateTex.colorSpace = THREE.SRGBColorSpace;
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 0.21),
      new THREE.MeshBasicMaterial({ map: plateTex })
    );
    plate.position.set(0, 3.72, 0.12);
    sigGroup.add(plate);

    const runtime: SignalRuntime = {
      def,
      aspect: def.aspect,
      passed: false,
      greenMesh,
      yellowMesh,
      redMesh,
    };
    this.applyAspect(runtime, def.aspect);
    this.signals.push(runtime);
    this.group.add(sigGroup);
  }

  private buildSpeedRestrictionBoards(track: Track): void {
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x3b4046,
      metalness: 0.6,
      roughness: 0.5,
    });
    const bounds = track.getTrackLateralBounds();

    for (const zone of track.route.speedRestrictions) {
      if (zone.startM <= 5) continue;
      const s = track.sampleAtDistance(zone.startM);
      const boardGroup = new THREE.Group();
      boardGroup.position.copy(s.position).addScaledVector(s.right, bounds.maxRight + 1.35);
      boardGroup.lookAt(
        boardGroup.position.x - s.tangent.x,
        boardGroup.position.y,
        boardGroup.position.z - s.tangent.z
      );

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8), postMat);
      post.position.y = 1.3;
      boardGroup.add(post);

      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#f5c518';
        ctx.beginPath();
        ctx.arc(64, 64, 60, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 10;
        ctx.strokeStyle = '#1b1d1f';
        ctx.stroke();
        ctx.fillStyle = '#111315';
        ctx.font = 'bold 54px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(zone.limitKmh), 64, 66);
      }
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(0.42, 24),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, side: THREE.DoubleSide })
      );
      disc.position.set(0, 2.65, 0.06);
      boardGroup.add(disc);
      this.group.add(boardGroup);
    }
  }

  private buildWhistleBoards(track: Track): void {
    const postMat = new THREE.MeshStandardMaterial({ color: 0x3b4046, metalness: 0.6 });
    const bounds = track.getTrackLateralBounds();
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#f5f5f0';
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#181c20';
      ctx.lineWidth = 12;
      ctx.strokeRect(6, 6, 116, 116);
      ctx.fillStyle = '#111417';
      ctx.font = 'bold 74px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('W', 64, 68);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const boardMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 });

    for (const c of track.route.crossings) {
      const dist = Math.max(20, c.distanceM - 190);
      const s = track.sampleAtDistance(dist);
      const grp = new THREE.Group();
      grp.position.copy(s.position).addScaledVector(s.right, bounds.maxRight + 1.2);
      grp.lookAt(grp.position.x - s.tangent.x, grp.position.y, grp.position.z - s.tangent.z);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.3, 6), postMat);
      post.position.y = 1.15;
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.06), boardMat);
      plate.position.set(0, 2.35, 0.04);
      grp.add(post, plate);
      this.group.add(grp);
    }
  }

  private applyAspect(sig: SignalRuntime, aspect: SignalAspect): void {
    sig.aspect = aspect;
    const setLens = (mesh: THREE.Mesh, colorKey: keyof typeof ASPECT_COLORS, active: boolean) => {
      const mat = mesh.material as THREE.MeshStandardMaterial;
      const palette = active ? ASPECT_COLORS[colorKey] : ASPECT_COLORS.off;
      mat.color.setHex(palette.on);
      mat.emissive.setHex(palette.emissive);
      mat.emissiveIntensity = active ? 2.6 : 0;
    };
    setLens(sig.greenMesh, 'clear', aspect === 'clear');
    setLens(sig.yellowMesh, 'caution', aspect === 'caution');
    setLens(sig.redMesh, 'stop', aspect === 'stop');
  }

  public update(dt: number, trainDistanceM: number): void {
    this.cycleTimer += dt;
    // Periodically clear caution approach signal M-APP once train is close (simulating dispatcher clearing)
    for (const sig of this.signals) {
      if (sig.def.id === 'sig-2' && !sig.passed) {
        const d = sig.def.distanceM - trainDistanceM;
        if (d < 220 && d > -10 && sig.aspect === 'caution') {
          this.applyAspect(sig, 'clear');
        }
      }
      if (sig.def.id === 'sig-4' && !sig.passed) {
        const d = sig.def.distanceM - trainDistanceM;
        if (d < 280 && d > 0 && sig.aspect === 'caution' && this.cycleTimer > 20) {
          this.applyAspect(sig, 'caution');
        }
      }

      // Detect passing a STOP signal (SPAD)
      if (
        this.lastTrainDist < sig.def.distanceM &&
        trainDistanceM >= sig.def.distanceM
      ) {
        sig.passed = true;
        if (sig.aspect === 'stop') {
          this.spadCount += 1;
        }
      }
    }
    this.lastTrainDist = trainDistanceM;
  }

  public reset(initialDistanceM: number): void {
    this.spadCount = 0;
    this.lastTrainDist = initialDistanceM;
    this.cycleTimer = 0;
    for (const sig of this.signals) {
      sig.passed = false;
      this.applyAspect(sig, sig.def.aspect);
    }
  }

  public getNextSignal(distanceM: number): {
    aspect: SignalAspect;
    distanceM: number;
    label: string;
  } {
    const next = this.signals.find((s) => s.def.distanceM > distanceM + 4);
    if (!next) {
      const last = this.signals[this.signals.length - 1];
      return {
        aspect: last.aspect,
        distanceM: Math.max(0, last.def.distanceM - distanceM),
        label: last.def.label,
      };
    }
    return {
      aspect: next.aspect,
      distanceM: next.def.distanceM - distanceM,
      label: next.def.label,
    };
  }

  public getSpadCount(): number {
    return this.spadCount;
  }
}
