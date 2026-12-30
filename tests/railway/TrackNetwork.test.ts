import { describe, expect, it } from 'vitest';
import { COASTAL_TEST_ROUTE } from '../../src/railway/RouteData';
import { TrackNetwork } from '../../src/railway/TrackNetwork';
import { Timetable } from '../../src/railway/Timetable';

describe('TrackNetwork & Timetable', () => {
  it('uses authentic 1,676 mm Sri Lankan broad gauge', () => {
    const net = new TrackNetwork(COASTAL_TEST_ROUTE);
    expect(net.track.gaugeM).toBeCloseTo(1.676, 3);
    expect(COASTAL_TEST_ROUTE.status).toBe('prototype');
  });

  it('applies speed restrictions accurately by track distance', () => {
    const net = new TrackNetwork(COASTAL_TEST_ROUTE);
    expect(net.getSpeedLimitAt(100)).toBe(40);
    expect(net.getSpeedLimitAt(500)).toBe(80);
    expect(net.getSpeedLimitAt(1000)).toBe(55);
    expect(net.getSpeedLimitAt(1790)).toBe(60);
  });

  it('tracks station proximity and timetable completion', () => {
    const tt = new Timetable(COASTAL_TEST_ROUTE);
    expect(tt.getServedCount()).toBe(1); // Starting terminal
    expect(tt.update(10, 1320, 45)).toBeNull(); // Moving too fast to count as stop
    const mid = tt.update(1, 1320, 0.2);
    expect(mid?.stationId).toBe('proto-mid');
    expect(tt.isComplete()).toBe(false);
    tt.update(1, 2490, 0);
    expect(tt.isComplete()).toBe(true);
  });
});
