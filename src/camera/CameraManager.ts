import * as THREE from 'three';
import type { CameraMode } from '../core/types';
import type { Track } from '../railway/Track';
import type { Train } from '../trains/Train';

const CAMERA_MODES: CameraMode[] = ['chase', 'cab', 'orbit', 'trackside', 'passenger'];

export class CameraManager {
  public readonly camera: THREE.PerspectiveCamera;
  private mode: CameraMode = 'chase';
  private orbitYaw = 0.68;
  private orbitPitch = 0.24;
  private orbitDist = 26;
  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private swayTime = 0;
  private tracksideAnchorM = 200;

  private readonly targetPos = new THREE.Vector3();
  private readonly lookAtPos = new THREE.Vector3();
  private readonly smoothPos = new THREE.Vector3();
  private readonly smoothLook = new THREE.Vector3();
  private initialized = false;

  constructor(aspect: number, canvas: HTMLCanvasElement) {
    this.camera = new THREE.PerspectiveCamera(58, aspect, 0.2, 4200);
    this.bindPointerOrbit(canvas);
  }

  private bindPointerOrbit(canvas: HTMLCanvasElement): void {
    canvas.addEventListener('pointerdown', (e) => {
      this.isDragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;

      if (this.mode === 'orbit' || this.mode === 'chase') {
        this.orbitYaw -= dx * 0.0065;
        this.orbitPitch = THREE.MathUtils.clamp(
          this.orbitPitch + dy * 0.005,
          0.06,
          1.12
        );
      }
    });
    window.addEventListener('pointerup', () => {
      this.isDragging = false;
    });
    canvas.addEventListener(
      'wheel',
      (e) => {
        if (this.mode === 'orbit' || this.mode === 'chase') {
          this.orbitDist = THREE.MathUtils.clamp(
            this.orbitDist + e.deltaY * 0.025,
            11,
            72
          );
        }
      },
      { passive: true }
    );
  }

  public setMode(mode: CameraMode, trainDistanceM?: number): void {
    this.mode = mode;
    if (mode === 'trackside' && trainDistanceM !== undefined) {
      this.tracksideAnchorM = trainDistanceM + 95;
    }
    this.camera.fov = mode === 'cab' ? 66 : mode === 'passenger' ? 62 : 56;
    this.camera.updateProjectionMatrix();
    this.initialized = false;
  }

  public cycleMode(trainDistanceM?: number): CameraMode {
    const idx = CAMERA_MODES.indexOf(this.mode);
    const next = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length];
    this.setMode(next, trainDistanceM);
    return next;
  }

  public getMode(): CameraMode {
    return this.mode;
  }

  public getModeLabel(): string {
    switch (this.mode) {
      case 'cab':
        return 'Driver Cab';
      case 'chase':
        return 'External Chase';
      case 'orbit':
        return 'Free Orbit';
      case 'trackside':
        return 'Trackside';
      case 'passenger':
        return 'Passenger';
    }
  }

  public resize(width: number, height: number): void {
    this.camera.aspect = Math.max(1, width) / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  public update(dt: number, train: Train, track: Track, speedMs: number): void {
    this.swayTime += dt;
    const locoObj = train.locomotive.group;
    const sample = train.getCurrentSample();

    if (this.mode === 'cab') {
      this.targetPos.copy(train.locomotive.cabCameraAnchor);
      // Subtle vibration/sway proportional to speed
      const sway = Math.min(1, Math.abs(speedMs) / 18) * 0.025;
      this.targetPos.x += Math.sin(this.swayTime * 4.3) * sway;
      this.targetPos.y += Math.sin(this.swayTime * 7.1) * sway * 0.65;
      locoObj.localToWorld(this.targetPos);

      this.lookAtPos.copy(train.locomotive.cabLookAnchor);
      locoObj.localToWorld(this.lookAtPos);
    } else if (this.mode === 'passenger') {
      const carriage = train.getLeadCarriage();
      if (carriage) {
        this.targetPos.copy(carriage.passengerCameraAnchor);
        carriage.group.localToWorld(this.targetPos);
        this.lookAtPos.copy(carriage.passengerLookAnchor);
        carriage.group.localToWorld(this.lookAtPos);
      } else {
        this.targetPos.copy(locoObj.position).add(new THREE.Vector3(-8, 4, 14));
        this.lookAtPos.copy(locoObj.position);
      }
    } else if (this.mode === 'trackside') {
      const distAhead = this.tracksideAnchorM - sample.distanceM;
      if (distAhead < -65 || distAhead > 240) {
        this.tracksideAnchorM = Math.min(
          track.totalLengthM - 40,
          sample.distanceM + (speedMs >= 0 ? 110 : -80)
        );
      }
      const ts = track.sampleAtDistance(this.tracksideAnchorM);
      this.targetPos
        .copy(ts.position)
        .addScaledVector(ts.right, -11.5)
        .add(new THREE.Vector3(0, 3.4, 0));
      this.lookAtPos.copy(locoObj.position).add(new THREE.Vector3(0, 2.2, 0));
    } else if (this.mode === 'orbit') {
      const focus = locoObj.position.clone().add(new THREE.Vector3(0, 2.2, 0));
      const horiz = Math.cos(this.orbitPitch) * this.orbitDist;
      const vert = Math.sin(this.orbitPitch) * this.orbitDist;
      this.targetPos.set(
        focus.x + Math.sin(this.orbitYaw) * horiz,
        Math.max(focus.y + vert, sample.position.y + 1.4),
        focus.z + Math.cos(this.orbitYaw) * horiz
      );
      this.lookAtPos.copy(focus);
    } else {
      // 'chase' — cinematic trailing 3/4 view behind & slightly left (ocean side)
      const backDist = this.orbitDist * 0.86;
      const sideOffset = -Math.sin(this.orbitYaw) * 14.5;
      const height = 4.6 + this.orbitPitch * 14;
      this.targetPos
        .copy(sample.position)
        .addScaledVector(sample.tangent, -backDist)
        .addScaledVector(sample.right, sideOffset)
        .add(new THREE.Vector3(0, height, 0));
      this.lookAtPos
        .copy(sample.position)
        .addScaledVector(sample.tangent, 12)
        .add(new THREE.Vector3(0, 2.4, 0));
    }

    if (!this.initialized || this.mode === 'cab' || this.mode === 'passenger') {
      this.smoothPos.copy(this.targetPos);
      this.smoothLook.copy(this.lookAtPos);
      this.initialized = true;
    } else {
      const blend = 1 - Math.exp(-dt * 6.5);
      this.smoothPos.lerp(this.targetPos, blend);
      this.smoothLook.lerp(this.lookAtPos, blend);
    }

    this.camera.position.copy(this.smoothPos);
    this.camera.lookAt(this.smoothLook);
  }
}
