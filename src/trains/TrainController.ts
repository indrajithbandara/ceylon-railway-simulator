import type { ReverserPosition, TrainControlState } from '../core/types';

/**
 * Normalizes and holds driver control inputs coming from keyboard,
 * mobile touch sliders, or gamepad controllers.
 */
export class TrainController {
  private state: TrainControlState = {
    throttle: 0,
    brake: 0.35, // start with holding brake applied at terminal
    reverser: 1,
    emergencyBrake: false,
    headlights: true,
    hornActive: false,
  };

  public getState(): TrainControlState {
    return { ...this.state };
  }

  public reset(): void {
    this.state = {
      throttle: 0,
      brake: 0.35,
      reverser: 1,
      emergencyBrake: false,
      headlights: true,
      hornActive: false,
    };
  }

  public setThrottle(value: number): void {
    this.state.throttle = Math.min(1, Math.max(0, value));
    if (this.state.throttle > 0 && this.state.emergencyBrake) {
      // Cannot apply traction while emergency brake is latched
      this.state.throttle = 0;
    }
  }

  public adjustThrottle(delta: number): void {
    this.setThrottle(this.state.throttle + delta);
  }

  public setBrake(value: number): void {
    this.state.brake = Math.min(1, Math.max(0, value));
  }

  public adjustBrake(delta: number): void {
    this.setBrake(this.state.brake + delta);
  }

  public setReverser(pos: ReverserPosition, currentSpeedKmh: number): boolean {
    // Only allow reverser change when train is essentially stopped (< 2 km/h)
    if (Math.abs(currentSpeedKmh) > 2.0 && pos !== this.state.reverser) {
      return false;
    }
    this.state.reverser = pos;
    return true;
  }

  public cycleReverser(dir: 1 | -1, currentSpeedKmh: number): boolean {
    const next = Math.min(1, Math.max(-1, this.state.reverser + dir)) as ReverserPosition;
    return this.setReverser(next, currentSpeedKmh);
  }

  public toggleEmergencyBrake(): void {
    this.state.emergencyBrake = !this.state.emergencyBrake;
    if (this.state.emergencyBrake) {
      this.state.throttle = 0;
      this.state.brake = 1;
    }
  }

  public releaseEmergencyBrake(): void {
    this.state.emergencyBrake = false;
  }

  public toggleHeadlights(): void {
    this.state.headlights = !this.state.headlights;
  }

  public setHorn(active: boolean): void {
    this.state.hornActive = active;
  }
}
