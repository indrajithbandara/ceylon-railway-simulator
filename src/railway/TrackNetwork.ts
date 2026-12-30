import type { RouteDefinition, SignalAspect, StationDef } from '../core/types';
import { Track } from './Track';

export interface NextStationInfo {
  currentStation: StationDef | null;
  nextStation: StationDef;
  distanceToNextM: number;
}

export class TrackNetwork {
  public readonly route: RouteDefinition;
  public readonly track: Track;

  constructor(route: RouteDefinition) {
    this.route = route;
    this.track = new Track(route);
  }

  public getSpeedLimitAt(distanceM: number): number {
    let limit = this.route.speedLimitKmh;
    for (const zone of this.route.speedRestrictions) {
      if (distanceM >= zone.startM && distanceM <= zone.endM) {
        limit = Math.min(limit, zone.limitKmh);
      }
    }
    return limit;
  }

  public getStationInfo(distanceM: number, heading: number): NextStationInfo {
    const stations = this.route.stations;
    let currentStation: StationDef | null = null;
    for (const st of stations) {
      if (Math.abs(distanceM - st.distanceM) <= st.platformLengthM * 0.45) {
        currentStation = st;
        break;
      }
    }

    if (heading >= 0) {
      const ahead = stations.find((st) => st.distanceM > distanceM + 10);
      if (ahead) {
        return {
          currentStation,
          nextStation: ahead,
          distanceToNextM: Math.max(0, ahead.distanceM - distanceM),
        };
      }
      const last = stations[stations.length - 1];
      return {
        currentStation,
        nextStation: last,
        distanceToNextM: Math.abs(last.distanceM - distanceM),
      };
    } else {
      const behind = [...stations]
        .reverse()
        .find((st) => st.distanceM < distanceM - 10);
      if (behind) {
        return {
          currentStation,
          nextStation: behind,
          distanceToNextM: Math.max(0, distanceM - behind.distanceM),
        };
      }
      const first = stations[0];
      return {
        currentStation,
        nextStation: first,
        distanceToNextM: Math.abs(distanceM - first.distanceM),
      };
    }
  }

  public isNearCrossing(distanceM: number, thresholdM = 160): boolean {
    return this.route.crossings.some(
      (c) => Math.abs(distanceM - c.distanceM) <= thresholdM
    );
  }

  public getDefaultSignalAspect(distanceM: number): SignalAspect {
    const next = this.route.signals.find((s) => s.distanceM > distanceM);
    return next ? next.aspect : 'clear';
  }
}
