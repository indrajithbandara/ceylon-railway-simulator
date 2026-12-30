import type { GameMode } from '../core/types';

export interface ActiveMission {
  id: string;
  title: string;
  objective: string;
  completed: boolean;
}

/**
 * Tracks active Phase 1 gameplay objective. Expanded mission trees
 * belong to Phase 4.
 */
export class MissionManager {
  private mode: GameMode = 'free-drive';
  private activeMission: ActiveMission | null = null;

  public startMode(mode: GameMode): void {
    this.mode = mode;
    if (mode === 'timetable') {
      this.activeMission = {
        id: 'proto-coastal-run',
        title: 'Coastal Test Run',
        objective: 'Stop at Midway Coastal Halt and finish at South Prototype Terminal.',
        completed: false,
      };
    } else {
      this.activeMission = {
        id: 'free-drive',
        title: 'Free Drive',
        objective: 'Explore the 1,676 mm Coastal Line test segment at your own pace.',
        completed: false,
      };
    }
  }

  public getMode(): GameMode {
    return this.mode;
  }

  public getActiveMission(): ActiveMission | null {
    return this.activeMission;
  }

  public markCompleted(): void {
    if (this.activeMission) {
      this.activeMission.completed = true;
    }
  }
}
