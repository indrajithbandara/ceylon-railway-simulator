import * as THREE from 'three';
import type { CarriageSpec, LocomotiveSpec, TrainControlState } from '../core/types';
import type { Track, TrackSample } from '../railway/Track';
import { Carriage } from './Carriage';
import { Locomotive } from './Locomotive';
import { TrainPhysics, type PhysicsSnapshot } from './TrainPhysics';

/**
 * Coordinates the coupled train consist (locomotive + passenger carriage(s)),
 * aligning each vehicle independently along the 1,676 mm track spline so
 * curves articulate authentically without derailing.
 */
export class Train {
  public readonly group = new THREE.Group();
  public readonly locomotive: Locomotive;
  public readonly carriages: Carriage[] = [];
  public readonly physics: TrainPhysics;

  private readonly locoSample: TrackSample;
  private readonly carriageSample: TrackSample;
  private readonly couplingGapM = 1.05;
  private readonly minDistanceM: number;
  private readonly maxDistanceM: number;
  private readonly tmpTarget = new THREE.Vector3();

  constructor(
    locoSpec: LocomotiveSpec,
    carriageSpecs: CarriageSpec[],
    track: Track,
    initialDistanceM: number
  ) {
    this.group.name = 'train-consist';
    this.locomotive = new Locomotive(locoSpec);
    this.group.add(this.locomotive.group);

    for (const cSpec of carriageSpecs) {
      const c = new Carriage(cSpec);
      this.carriages.push(c);
      this.group.add(c.group);
    }

    this.physics = new TrainPhysics(locoSpec, carriageSpecs, initialDistanceM);
    this.locoSample = track.sampleAtDistance(initialDistanceM);
    this.carriageSample = track.sampleAtDistance(initialDistanceM);

    const trailingLen = carriageSpecs.reduce(
      (sum, c) => sum + c.lengthM + this.couplingGapM,
      0
    );
    // Keep locomotive + carriages safely inside the buffer stops
    this.minDistanceM = 28 + trailingLen + locoSpec.lengthM / 2;
    this.maxDistanceM = track.totalLengthM - 28 - locoSpec.lengthM / 2;

    this.alignToTrack(track, initialDistanceM);
  }

  public getBounds(): { minDistanceM: number; maxDistanceM: number } {
    return {
      minDistanceM: this.minDistanceM,
      maxDistanceM: this.maxDistanceM,
    };
  }

  public reset(track: Track, distanceM: number): void {
    const safeDist = Math.min(Math.max(distanceM, this.minDistanceM), this.maxDistanceM);
    this.physics.reset(safeDist);
    this.alignToTrack(track, safeDist);
  }

  public step(
    dt: number,
    controls: TrainControlState,
    track: Track,
    adhesionMultiplier: number
  ): PhysicsSnapshot {
    track.sampleAtDistance(this.physics.getDistanceM(), this.locoSample);

    const snap = this.physics.step(dt, controls, {
      gradient: this.locoSample.gradient,
      curvature: this.locoSample.curvature,
      adhesionMultiplier,
      minDistanceM: this.minDistanceM,
      maxDistanceM: this.maxDistanceM,
    });

    this.alignToTrack(track, snap.distanceM);

    const brakeVisualRatio = controls.emergencyBrake ? 1 : controls.brake;
    this.locomotive.updateVisuals(
      dt,
      snap.speedMs,
      controls.throttle,
      brakeVisualRatio,
      controls.headlights,
      controls.reverser
    );
    for (const c of this.carriages) {
      c.updateVisuals(dt, snap.speedMs);
    }

    return snap;
  }

  private alignToTrack(track: Track, locoDistM: number): void {
    track.sampleAtDistance(locoDistM, this.locoSample);
    this.placeUnit(this.locomotive.group, this.locoSample, track.railTopHeightM);

    let offset = this.locomotive.spec.lengthM / 2;
    for (const c of this.carriages) {
      offset += this.couplingGapM + c.spec.lengthM / 2;
      track.sampleAtDistance(locoDistM - offset, this.carriageSample);
      this.placeUnit(c.group, this.carriageSample, track.railTopHeightM);
      offset += c.spec.lengthM / 2;
    }
  }

  private placeUnit(unit: THREE.Group, sample: TrackSample, railTopY: number): void {
    // Locomotive/carriage local -Z faces forward along track tangent
    unit.position.set(
      sample.position.x,
      sample.position.y + railTopY,
      sample.position.z
    );
    this.tmpTarget.copy(unit.position).sub(sample.tangent);
    unit.lookAt(this.tmpTarget);
  }

  public getCurrentSample(): TrackSample {
    return this.locoSample;
  }

  public getLeadCarriage(): Carriage | null {
    return this.carriages[0] ?? null;
  }
}
