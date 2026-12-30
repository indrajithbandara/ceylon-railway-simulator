import { describe, expect, it } from 'vitest';
import { TrainController } from '../../src/trains/TrainController';

describe('TrainController', () => {
  it('blocks reverser changes while moving above 2 km/h', () => {
    const ctrl = new TrainController();
    expect(ctrl.setReverser(-1, 25)).toBe(false);
    expect(ctrl.getState().reverser).toBe(1);
    expect(ctrl.setReverser(-1, 0.5)).toBe(true);
    expect(ctrl.getState().reverser).toBe(-1);
  });

  it('cuts throttle and locks brake during emergency brake', () => {
    const ctrl = new TrainController();
    ctrl.setThrottle(0.8);
    ctrl.toggleEmergencyBrake();
    expect(ctrl.getState().emergencyBrake).toBe(true);
    expect(ctrl.getState().throttle).toBe(0);
    expect(ctrl.getState().brake).toBe(1);

    ctrl.setThrottle(0.5);
    expect(ctrl.getState().throttle).toBe(0);
  });

  it('clamps throttle and brake between 0 and 1', () => {
    const ctrl = new TrainController();
    ctrl.setThrottle(2.5);
    ctrl.setBrake(-0.4);
    expect(ctrl.getState().throttle).toBe(1);
    expect(ctrl.getState().brake).toBe(0);
  });
});
