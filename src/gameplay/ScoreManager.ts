export interface AchievementDef {
  id: string;
  title: string;
  description: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first-departure',
    title: 'First Departure',
    description: 'Reach 10 km/h aboard Class M2 on the Coastal Line Test Track.',
  },
  {
    id: 'horn-salute',
    title: 'Coastal Crossing Whistle',
    description: 'Sound the dual-tone air horn while driving.',
  },
  {
    id: 'midway-stop',
    title: 'Midway Halt Stop',
    description: 'Bring the train to a halt at Midway Coastal Halt.',
  },
  {
    id: 'full-run',
    title: 'Prototype Run Complete',
    description: 'Complete the run to South Prototype Terminal.',
  },
];

export class ScoreManager {
  private score = 1000;
  private speedingSeconds = 0;
  private distanceAccumM = 0;
  private maxSpeedKmh = 0;
  private hornUsed = false;
  private unlocked: Set<string>;

  constructor(initialUnlocked: string[] = []) {
    this.unlocked = new Set(initialUnlocked);
  }

  public resetRun(): void {
    this.score = 1000;
    this.speedingSeconds = 0;
    this.distanceAccumM = 0;
  }

  public update(
    dt: number,
    speedMs: number,
    speedLimitKmh: number,
    hornActive: boolean
  ): string | null {
    const speedKmh = Math.abs(speedMs) * 3.6;
    this.distanceAccumM += Math.abs(speedMs) * dt;
    if (speedKmh > this.maxSpeedKmh) this.maxSpeedKmh = speedKmh;

    if (speedKmh > speedLimitKmh + 2) {
      this.speedingSeconds += dt;
      this.score = Math.max(0, this.score - dt * 6);
    }

    if (hornActive) this.hornUsed = true;

    if (!this.unlocked.has('first-departure') && speedKmh >= 10) {
      this.unlocked.add('first-departure');
      return 'first-departure';
    }
    if (!this.unlocked.has('horn-salute') && this.hornUsed) {
      this.unlocked.add('horn-salute');
      return 'horn-salute';
    }
    return null;
  }

  public awardStationStop(stationId: string): string | null {
    this.score += 250;
    if (stationId === 'proto-mid' && !this.unlocked.has('midway-stop')) {
      this.unlocked.add('midway-stop');
      return 'midway-stop';
    }
    if (stationId === 'proto-south' && !this.unlocked.has('full-run')) {
      this.unlocked.add('full-run');
      return 'full-run';
    }
    return null;
  }

  public penalizeSpad(): void {
    this.score = Math.max(0, this.score - 250);
  }

  public getScore(): number {
    return Math.round(this.score);
  }

  public getDistanceKm(): number {
    return this.distanceAccumM / 1000;
  }

  public getMaxSpeedKmh(): number {
    return this.maxSpeedKmh;
  }

  public getSpeedingSeconds(): number {
    return this.speedingSeconds;
  }

  public getUnlocked(): string[] {
    return Array.from(this.unlocked);
  }
}
