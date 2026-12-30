import type { RouteDefinition } from '../core/types';

export interface TimetableStop {
  stationId: string;
  stationName: string;
  distanceM: number;
  targetSecondsFromStart: number;
  arrived: boolean;
  arrivalTimeS: number | null;
}

/**
 * Simple prototype timetable tracker for scheduled run feedback.
 */
export class Timetable {
  public readonly stops: TimetableStop[];
  private elapsedSeconds = 0;

  constructor(route: RouteDefinition) {
    this.stops = route.stations.map((st, idx) => ({
      stationId: st.id,
      stationName: st.name,
      distanceM: st.distanceM,
      // Estimated run time at ~42 km/h average including accel/brake
      targetSecondsFromStart: idx === 0 ? 0 : Math.round((st.distanceM - route.stations[0].distanceM) / 11.5) + idx * 25,
      arrived: idx === 0,
      arrivalTimeS: idx === 0 ? 0 : null,
    }));
  }

  public reset(): void {
    this.elapsedSeconds = 0;
    this.stops.forEach((s, idx) => {
      s.arrived = idx === 0;
      s.arrivalTimeS = idx === 0 ? 0 : null;
    });
  }

  public update(dt: number, trainDistanceM: number, speedKmh: number): TimetableStop | null {
    this.elapsedSeconds += dt;
    if (speedKmh > 1.5) return null;

    for (const stop of this.stops) {
      if (!stop.arrived && Math.abs(trainDistanceM - stop.distanceM) <= 55) {
        stop.arrived = true;
        stop.arrivalTimeS = this.elapsedSeconds;
        return stop;
      }
    }
    return null;
  }

  public getElapsedSeconds(): number {
    return this.elapsedSeconds;
  }

  public getServedCount(): number {
    return this.stops.filter((s) => s.arrived).length;
  }

  public isComplete(): boolean {
    return this.stops.every((s) => s.arrived);
  }
}
