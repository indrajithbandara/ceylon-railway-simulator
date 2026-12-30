import { describe, expect, it } from 'vitest';
import {
  AVAILABLE_ROUTES,
  CLASS_M2_SPEC,
  COASTAL_TEST_ROUTE,
  COLOMBO_FORT_MOUNT_LAVINIA_ROUTE,
  PASSENGER_CARRIAGE_SPEC,
} from '../../src/railway/RouteData';
import { validateRoute } from '../../src/railway/RouteValidator';
import { DOUBLE_TRACK_SPACING_M, Track } from '../../src/railway/Track';
import { TrainPhysics } from '../../src/trains/TrainPhysics';

describe('RouteValidator & Phase 2 Coastal Line Route', () => {
  it('validates both the Colombo Fort – Mount Lavinia route and preserved prototype route', () => {
    for (const route of AVAILABLE_ROUTES) {
      const res = validateRoute(route);
      expect(res.valid).toBe(true);
      expect(res.errors).toEqual([]);
    }
  });

  it('rejects non-broad-gauge and unordered station routes', () => {
    const bad = {
      ...COASTAL_TEST_ROUTE,
      gaugeMm: 1435,
      stations: [
        COASTAL_TEST_ROUTE.stations[1],
        COASTAL_TEST_ROUTE.stations[0],
      ],
    };
    const res = validateRoute(bad);
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThanOrEqual(2);
  });

  it('contains all 8 verified stations from Colombo Fort to Mount Lavinia in sequence', () => {
    const codes = COLOMBO_FORT_MOUNT_LAVINIA_ROUTE.stations.map((s) => s.code);
    expect(codes).toEqual(['FOT', 'SCR', 'KPN', 'KLP', 'BPT', 'WTE', 'DWL', 'MLV']);
    expect(COLOMBO_FORT_MOUNT_LAVINIA_ROUTE.trackCount).toBe(2);
    expect(COLOMBO_FORT_MOUNT_LAVINIA_ROUTE.oceanSide).toBe('right');
    expect(COLOMBO_FORT_MOUNT_LAVINIA_ROUTE.metadata?.realLengthKm).toBeCloseTo(14.21, 2);
  });

  it('samples double-track geometry and elevation smoothly along the 14.21 km spline', () => {
    const track = new Track(COLOMBO_FORT_MOUNT_LAVINIA_ROUTE);
    expect(track.trackCount).toBe(2);
    expect(Math.abs(track.secondTrackOffsetM)).toBeCloseTo(DOUBLE_TRACK_SPACING_M, 2);
    expect(track.totalLengthM).toBeGreaterThan(14_000);

    const start = track.sampleAtDistance(115);
    const deh = track.sampleAtDistance(12_135);
    const end = track.sampleAtDistance(14_325);
    expect(start.position.y).toBeCloseTo(4.87, 0);
    expect(deh.position.y).toBeLessThan(3.5);
    expect(end.position.y).toBeGreaterThan(3.5);
  });

  it('runs Class M2 physics accurately with verified G12 tractive effort on the Coastal Line', () => {
    expect(CLASS_M2_SPEC.maxTractiveEffortN).toBe(187_300);
    const physics = new TrainPhysics(CLASS_M2_SPEC, [PASSENGER_CARRIAGE_SPEC], 117);
    let snap = physics.step(0.05, {
      throttle: 0.8,
      brake: 0,
      reverser: 1,
      emergencyBrake: false,
      headlights: true,
      hornActive: false,
    }, {
      gradient: -0.002,
      curvature: 0.0002,
      adhesionMultiplier: 1.0,
      minDistanceM: 40,
      maxDistanceM: 14_480,
    });

    for (let i = 0; i < 200; i++) {
      snap = physics.step(0.05, {
        throttle: 0.8,
        brake: 0,
        reverser: 1,
        emergencyBrake: false,
        headlights: true,
        hornActive: false,
      }, {
        gradient: 0,
        curvature: 0,
        adhesionMultiplier: 1.0,
        minDistanceM: 40,
        maxDistanceM: 14_480,
      });
    }
    expect(snap.speedKmh).toBeGreaterThan(25);
    expect(snap.distanceM).toBeGreaterThan(160);
  });
});
