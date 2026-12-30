/**
 * Career Mode progression scaffold.
 * Planned for Phase 4 — not yet active in the Phase 1 prototype.
 */
export interface CareerRank {
  level: number;
  title: string;
  unlocked: boolean;
}

export class CareerManager {
  public readonly status = 'planned-phase-4';

  public getPlannedRanks(): CareerRank[] {
    return [
      { level: 1, title: 'Trainee Locomotive Driver', unlocked: false },
      { level: 2, title: 'Suburban Coastal Driver', unlocked: false },
      { level: 3, title: 'Main Line Express Driver', unlocked: false },
      { level: 4, title: 'Up-Country Specialist', unlocked: false },
    ];
  }
}
