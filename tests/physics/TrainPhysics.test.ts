import { describe, expect, it } from 'vitest';
import { CLASS_M2_SPEC, PASSENGER_CARRIAGE_SPEC } from '../../src/railway/RouteData';
import { TrainPhysics } from '../../src/trains/TrainPhysics';

const flatEnv = {
  gradient: 0,
  curvature: 0,
  adhesionMultiplier: 1.0,
  minDistanceM: 40,
  maxDistanceM: 2500,
};

describe('TrainPhysics', () => {
  it('combines locomotive and carriage masses', () => {
    const physics = new TrainPhysics(CLASS_M2_SPEC, [PASSENGER_CARRIAGE_SPEC], 100);
    expect(physics.getTotalMassKg()).toBe(79_000 + 34_000);
  });

  it('accelerates forward when throttle applied and brakes released', () => {
    const physics = new TrainPhysics(CLASS_M2_SPEC, [PASSENGER_CARRIAGE_SPEC], 100);
    let snap = physics.step(0.05, {
      throttle: 0.75,
      brake: 0,
      reverser: 1,
      emergencyBrake: false,
      headlights: true,
      hornActive: false,
    }, flatEnv);

    for (let i = 0; i < 120; i++) {
      snap = physics.step(0.05, {
        throttle: 0.75,
        brake: 0,
        reverser: 1,
        emergencyBrake: false,
        headlights: true,
        hornActive: false,
      }, flatEnv);
    }

    expect(snap.speedKmh).toBeGreaterThan(15);
    expect(snap.distanceM).toBeGreaterThan(100);
  });

  it('decelerates to a stop and drops brake pipe pressure under emergency brake', () => {
    const physics = new TrainPhysics(CLASS_M2_SPEC, [PASSENGER_CARRIAGE_SPEC], 100);
    for (let i = 0; i < 160; i++) {
      physics.step(0.05, {
        throttle: 0.85,
        brake: 0,
        reverser: 1,
        emergencyBrake: false,
        headlights: true,
        hornActive: false,
      }, flatEnv);
    }
    const movingSpeed = physics.getSpeedKmh();
    expect(movingSpeed).toBeGreaterThan(20);

    let snap = physics.step(0.05, {
      throttle: 0,
      brake: 1,
      reverser: 1,
      emergencyBrake: true,
      headlights: true,
      hornActive: false,
    }, flatEnv);

    for (let i = 0; i < 360; i++) {
      snap = physics.step(0.05, {
        throttle: 0,
        brake: 1,
        reverser: 1,
        emergencyBrake: true,
        headlights: true,
        hornActive: false,
      }, flatEnv);
    }

    expect(snap.brakePipePressureBar).toBeLessThan(0.1);
    expect(snap.speedKmh).toBe(0);
  });

  it('clamps train inside buffer stop boundaries so it never leaves the track', () => {
    const physics = new TrainPhysics(CLASS_M2_SPEC, [PASSENGER_CARRIAGE_SPEC], 2498);
    let snap = physics.step(0.05, {
      throttle: 1.0,
      brake: 0,
      reverser: 1,
      emergencyBrake: false,
      headlights: true,
      hornActive: false,
    }, flatEnv);

    for (let i = 0; i < 120; i++) {
      snap = physics.step(0.05, {
        throttle: 1.0,
        brake: 0,
        reverser: 1,
        emergencyBrake: false,
        headlights: true,
        hornActive: false,
      }, flatEnv);
    }

    expect(snap.distanceM).toBe(2500);
    expect(snap.atBufferStop).toBe(true);
    expect(snap.speedMs).toBe(0);
  });

  it('detects reduced wheel-rail adhesion (wheel slip) on wet rails at high throttle', () => {
    const physics = new TrainPhysics(CLASS_M2_SPEC, [PASSENGER_CARRIAGE_SPEC], 100);
    const wetSnap = physics.step(0.05, {
      throttle: 1.0,
      brake: 0,
      reverser: 1,
      emergencyBrake: false,
      headlights: true,
      hornActive: false,
    }, { ...flatEnv, adhesionMultiplier: 0.72 });

    expect(wetSnap.wheelSlip).toBe(true);
  });

  it('accelerates smoothly from standstill at 60 Hz across N2, N4, N6, and N8 (no speed-threshold stall)', () => {
    for (const throttle of [0.25, 0.5, 0.75, 1.0]) {
      const physics = new TrainPhysics(CLASS_M2_SPEC, [PASSENGER_CARRIAGE_SPEC], 117);
      let snap = physics.step(1 / 60, {
        throttle,
        brake: 0,
        reverser: 1,
        emergencyBrake: false,
        headlights: true,
        hornActive: false,
      }, flatEnv);

      for (let i = 0; i < 180; i++) {
        snap = physics.step(1 / 60, {
          throttle,
          brake: 0,
          reverser: 1,
          emergencyBrake: false,
          headlights: true,
          hornActive: false,
        }, flatEnv);
      }

      expect(snap.speedKmh).toBeGreaterThan(2.0);
      expect(snap.distanceM).toBeGreaterThan(118);
    }
  });
});
