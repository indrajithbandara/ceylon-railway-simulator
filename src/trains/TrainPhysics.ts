import type {
  CarriageSpec,
  LocomotiveSpec,
  ReverserPosition,
  TrainControlState,
} from '../core/types';

export interface PhysicsEnvironment {
  gradient: number; // rise / run (e.g., 0.01 = 1% uphill)
  curvature: number; // 1 / radius in m^-1
  adhesionMultiplier: number; // 1.0 dry, ~0.72 wet/rain
  minDistanceM: number;
  maxDistanceM: number;
}

export interface PhysicsSnapshot {
  distanceM: number;
  speedMs: number;
  speedKmh: number;
  accelerationMs2: number;
  tractiveEffortN: number;
  brakingForceN: number;
  resistanceN: number;
  gradientForceN: number;
  brakePipePressureBar: number;
  mainReservoirBar: number;
  wheelSlip: boolean;
  atBufferStop: boolean;
  stoppingDistanceM: number;
  totalMassKg: number;
  throttleNotch: number;
}

const GRAVITY = 9.80665;
const MAX_BRAKE_PIPE_BAR = 5.0;
const FULL_SERVICE_DROP_BAR = 1.6;
const MAIN_RESERVOIR_BAR = 8.5;
const TRANSMISSION_EFFICIENCY = 0.82;
const DRY_ADHESION = 0.28;

export class TrainPhysics {
  private readonly loco: LocomotiveSpec;
  private readonly totalMassKg: number;
  private readonly adhesiveMassKg: number;
  private readonly maxServiceBrakeN: number;
  private readonly emergencyBrakeN: number;

  private distanceM = 0;
  private speedMs = 0; // signed along track: positive forward, negative reverse
  private accelerationMs2 = 0;
  private tractiveEffortN = 0;
  private brakingForceN = 0;
  private resistanceN = 0;
  private gradientForceN = 0;
  private brakePipePressureBar = MAX_BRAKE_PIPE_BAR;
  private appliedBrakeRatio = 0;
  private wheelSlip = false;
  private atBufferStop = false;

  constructor(
    loco: LocomotiveSpec,
    carriages: CarriageSpec[] = [],
    initialDistanceM = 0
  ) {
    this.loco = loco;
    this.distanceM = initialDistanceM;

    const carriageMass = carriages.reduce((sum, c) => sum + c.massKg, 0);
    this.totalMassKg = loco.massKg + carriageMass;
    this.adhesiveMassKg = loco.massKg * loco.adhesiveFraction;

    const carriageServiceBrake = carriages.reduce(
      (sum, c) => sum + c.maxServiceBrakeN,
      0
    );
    const carriageEmergencyBrake = carriages.reduce(
      (sum, c) => sum + c.emergencyBrakeN,
      0
    );
    this.maxServiceBrakeN = loco.maxServiceBrakeN + carriageServiceBrake;
    this.emergencyBrakeN = loco.emergencyBrakeN + carriageEmergencyBrake;
  }

  public reset(distanceM: number): void {
    this.distanceM = distanceM;
    this.speedMs = 0;
    this.accelerationMs2 = 0;
    this.tractiveEffortN = 0;
    this.brakingForceN = 0;
    this.resistanceN = 0;
    this.gradientForceN = 0;
    this.brakePipePressureBar = MAX_BRAKE_PIPE_BAR;
    this.appliedBrakeRatio = 0;
    this.wheelSlip = false;
    this.atBufferStop = false;
  }

  public step(
    dt: number,
    controls: TrainControlState,
    env: PhysicsEnvironment
  ): PhysicsSnapshot {
    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    const absSpeed = Math.abs(this.speedMs);
    const maxSpeedMs = this.loco.maxSpeedKmh / 3.6;

    // 1. Air brake pipe pressure simulation
    const targetPipeBar = controls.emergencyBrake
      ? 0.0
      : MAX_BRAKE_PIPE_BAR - controls.brake * FULL_SERVICE_DROP_BAR;
    const pipeRate = controls.emergencyBrake
      ? 6.5
      : targetPipeBar < this.brakePipePressureBar
        ? 1.15 // venting is quicker than recharging
        : 0.72; // compressor recharge
    const pipeDelta = targetPipeBar - this.brakePipePressureBar;
    const maxStep = pipeRate * safeDt;
    if (Math.abs(pipeDelta) <= maxStep) {
      this.brakePipePressureBar = targetPipeBar;
    } else {
      this.brakePipePressureBar += Math.sign(pipeDelta) * maxStep;
    }

    // Derive applied brake ratio from pressure drop
    const pressureDrop = MAX_BRAKE_PIPE_BAR - this.brakePipePressureBar;
    this.appliedBrakeRatio = controls.emergencyBrake
      ? 1.0
      : Math.min(1.0, Math.max(0, pressureDrop / FULL_SERVICE_DROP_BAR));

    // 2. Diesel-electric tractive effort (notched 0..8 feel)
    const effectiveThrottle = controls.emergencyBrake
      ? 0
      : Math.min(1, Math.max(0, controls.throttle));
    const throttleNotch = Math.round(effectiveThrottle * 8);
    const notchedPowerRatio = throttleNotch / 8;

    let rawTractionN = 0;
    if (controls.reverser !== 0 && notchedPowerRatio > 0) {
      const powerAvailable =
        this.loco.powerWatts * notchedPowerRatio * TRANSMISSION_EFFICIENCY;
      const powerLimitedForce = powerAvailable / Math.max(absSpeed, 1.4);
      const maxForNotch = this.loco.maxTractiveEffortN * Math.pow(notchedPowerRatio, 0.85);
      rawTractionN = Math.min(maxForNotch, powerLimitedForce);
      // Soft governor taper above 95% of locomotive max speed
      if (absSpeed > maxSpeedMs * 0.94) {
        const taper = Math.max(
          0,
          1 - (absSpeed - maxSpeedMs * 0.94) / (maxSpeedMs * 0.08)
        );
        rawTractionN *= taper;
      }
      // Reduce traction when brakes are heavily applied
      if (this.appliedBrakeRatio > 0.15) {
        rawTractionN *= Math.max(0, 1 - this.appliedBrakeRatio * 0.85);
      }
    }

    // 3. Adhesion & wheel slip check
    const maxAdhesionN =
      this.adhesiveMassKg * GRAVITY * DRY_ADHESION * env.adhesionMultiplier;
    if (rawTractionN > maxAdhesionN && absSpeed < 22) {
      this.wheelSlip = true;
      // Wheel slip drops effective tractive effort by ~18%
      rawTractionN = maxAdhesionN * 0.82;
    } else {
      this.wheelSlip = false;
    }

    const signedTractionN = rawTractionN * controls.reverser;
    this.tractiveEffortN = rawTractionN;

    // 4. Davis-style running & aerodynamic resistance (magnitude)
    const massTonnes = this.totalMassKg / 1000;
    const rollingN = massTonnes * (12.0 + 0.18 * absSpeed);
    const aeroN = 3.8 * absSpeed * absSpeed;
    this.resistanceN = absSpeed > 0.01 ? rollingN + aeroN : 0;
    const curveN = this.totalMassKg * GRAVITY * Math.abs(env.curvature) * 0.0006 * 100;
    const totalDragN = this.resistanceN + (absSpeed > 0.01 ? curveN : 0);

    // 5. Gradient force (positive uphill opposes positive direction)
    const slopeAngle = Math.atan(env.gradient);
    this.gradientForceN = this.totalMassKg * GRAVITY * Math.sin(slopeAngle);

    // 6. Braking force magnitude
    const maxBrakeAvailable = controls.emergencyBrake
      ? this.emergencyBrakeN
      : this.maxServiceBrakeN;
    this.brakingForceN = this.appliedBrakeRatio * maxBrakeAvailable;

    // 7. Integrate longitudinal force balance
    let netForceN = signedTractionN - this.gradientForceN;
    if (absSpeed > 0.004) {
      const motionDir = Math.sign(this.speedMs);
      netForceN -= motionDir * (totalDragN + this.brakingForceN);
      this.accelerationMs2 = netForceN / this.totalMassKg;
      const nextSpeed = this.speedMs + this.accelerationMs2 * safeDt;
      // Prevent braking/drag from reversing direction through zero
      if (Math.sign(nextSpeed) !== motionDir && Math.abs(signedTractionN) < this.brakingForceN + totalDragN) {
        this.speedMs = 0;
        this.accelerationMs2 = 0;
      } else {
        this.speedMs = nextSpeed;
      }
    } else {
      // Starting from standstill: must overcome static holding force
      const staticBrake = this.brakingForceN + massTonnes * 14.0;
      const driveAfterSlope = signedTractionN - this.gradientForceN;
      if (Math.abs(driveAfterSlope) > staticBrake) {
        const excess = driveAfterSlope - Math.sign(driveAfterSlope) * staticBrake;
        this.accelerationMs2 = excess / this.totalMassKg;
        this.speedMs += this.accelerationMs2 * safeDt;
      } else {
        this.speedMs = 0;
        this.accelerationMs2 = 0;
      }
    }

    // Clamp to physical max speed with slight margin
    const hardMaxMs = maxSpeedMs * 1.02;
    if (Math.abs(this.speedMs) > hardMaxMs) {
      this.speedMs = Math.sign(this.speedMs) * hardMaxMs;
    }

    // 8. Advance position along track spline & enforce buffer stops
    let nextDistance = this.distanceM + this.speedMs * safeDt;
    this.atBufferStop = false;
    if (nextDistance < env.minDistanceM) {
      nextDistance = env.minDistanceM;
      if (this.speedMs < 0) {
        this.speedMs = 0;
        this.accelerationMs2 = 0;
      }
      this.atBufferStop = true;
    } else if (nextDistance > env.maxDistanceM) {
      nextDistance = env.maxDistanceM;
      if (this.speedMs > 0) {
        this.speedMs = 0;
        this.accelerationMs2 = 0;
      }
      this.atBufferStop = true;
    }
    this.distanceM = nextDistance;

    // 9. Estimated service stopping distance from current speed
    const serviceDecel = Math.max(0.2, this.maxServiceBrakeN / this.totalMassKg);
    const stoppingDistanceM =
      (this.speedMs * this.speedMs) / (2 * serviceDecel);

    return {
      distanceM: this.distanceM,
      speedMs: this.speedMs,
      speedKmh: Math.abs(this.speedMs) * 3.6,
      accelerationMs2: this.accelerationMs2,
      tractiveEffortN: this.tractiveEffortN,
      brakingForceN: this.brakingForceN,
      resistanceN: this.resistanceN,
      gradientForceN: this.gradientForceN,
      brakePipePressureBar: this.brakePipePressureBar,
      mainReservoirBar: MAIN_RESERVOIR_BAR,
      wheelSlip: this.wheelSlip,
      atBufferStop: this.atBufferStop,
      stoppingDistanceM,
      totalMassKg: this.totalMassKg,
      throttleNotch,
    };
  }

  public getDistanceM(): number {
    return this.distanceM;
  }

  public getSpeedMs(): number {
    return this.speedMs;
  }

  public getSpeedKmh(): number {
    return Math.abs(this.speedMs) * 3.6;
  }

  public getTotalMassKg(): number {
    return this.totalMassKg;
  }

  public static formatReverser(reverser: ReverserPosition): string {
    if (reverser === 1) return 'FWD';
    if (reverser === -1) return 'REV';
    return 'NEU';
  }
}
