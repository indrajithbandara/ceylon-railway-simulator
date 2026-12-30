export interface PauseMenuCallbacks {
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onReturnMainMenu: () => void;
}

export class PauseMenu {
  public readonly element: HTMLElement;
  private readonly statsEl: HTMLElement;

  constructor(callbacks: PauseMenuCallbacks) {
    this.element = document.createElement('div');
    this.element.id = 'pause-menu';
    this.element.className = 'modal-overlay hidden';
    this.element.setAttribute('role', 'dialog');
    this.element.setAttribute('aria-modal', 'true');

    this.element.innerHTML = `
      <div class="modal-card pause-card">
        <div class="modal-header">
          <h2>Simulation Paused</h2>
        </div>
        <div class="modal-body">
          <div class="pause-stats" id="pause-stats"></div>
          <div class="pause-actions">
            <button type="button" id="pause-resume" class="menu-btn primary compact">Resume Driving</button>
            <button type="button" id="pause-restart" class="menu-btn compact">Restart at Terminal</button>
            <button type="button" id="pause-settings" class="menu-btn compact">Settings</button>
            <button type="button" id="pause-main-menu" class="menu-btn compact">Main Menu</button>
          </div>
        </div>
      </div>
    `;

    this.statsEl = this.element.querySelector('#pause-stats') as HTMLElement;

    this.element.querySelector('#pause-resume')?.addEventListener('click', () => callbacks.onResume());
    this.element.querySelector('#pause-restart')?.addEventListener('click', () => callbacks.onRestart());
    this.element.querySelector('#pause-settings')?.addEventListener('click', () => callbacks.onOpenSettings());
    this.element.querySelector('#pause-main-menu')?.addEventListener('click', () => callbacks.onReturnMainMenu());
  }

  public show(summary: { distanceKm: number; score: number; stationsServed: number; spadCount: number }): void {
    this.statsEl.innerHTML = `
      <div><span>Distance</span><strong class="mono">${summary.distanceKm.toFixed(2)} km</strong></div>
      <div><span>Score</span><strong class="mono">${summary.score}</strong></div>
      <div><span>Stops</span><strong class="mono">${summary.stationsServed}</strong></div>
      <div><span>SPAD</span><strong class="mono">${summary.spadCount}</strong></div>
    `;
    this.element.classList.remove('hidden');
  }

  public hide(): void {
    this.element.classList.add('hidden');
  }
}
