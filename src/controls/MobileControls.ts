import type { ReverserPosition } from '../core/types';

export interface MobileControlCallbacks {
  onThrottleChange: (value: number) => void;
  onBrakeChange: (value: number) => void;
  onReverserChange: (pos: ReverserPosition) => void;
  onHornChange: (active: boolean) => void;
  onCycleCamera: () => void;
  onEmergencyBrake: () => void;
}

/**
 * Touch-friendly mobile driving controls with vertical throttle/brake sliders,
 * reverser selector, horn hold button, camera switch, and swappable sides.
 */
export class MobileControls {
  public readonly element: HTMLElement;
  private readonly throttleInput: HTMLInputElement;
  private readonly brakeInput: HTMLInputElement;
  private readonly throttleValEl: HTMLElement;
  private readonly brakeValEl: HTMLElement;
  private readonly revButtons: Record<ReverserPosition, HTMLButtonElement>;

  constructor(callbacks: MobileControlCallbacks) {
    this.element = document.createElement('div');
    this.element.className = 'mobile-controls';
    this.element.id = 'mobile-controls';

    this.element.innerHTML = `
      <div class="mc-side mc-left" id="mc-left">
        <div class="mc-slider-wrap brake">
          <span class="mc-label">BRK</span>
          <input id="mc-brake-slider" type="range" min="0" max="100" value="35" step="1" aria-label="Brake slider" />
          <span class="mc-val" id="mc-brake-val">35%</span>
        </div>
        <div class="mc-rev-group" role="group" aria-label="Reverser">
          <button type="button" id="mc-rev-fwd" data-rev="1" class="mc-rev-btn active">F</button>
          <button type="button" id="mc-rev-neu" data-rev="0" class="mc-rev-btn">N</button>
          <button type="button" id="mc-rev-rev" data-rev="-1" class="mc-rev-btn">R</button>
        </div>
      </div>

      <div class="mc-side mc-right" id="mc-right">
        <div class="mc-quick-actions">
          <button type="button" id="mc-btn-horn" class="mc-action-btn" aria-label="Hold horn">HORN</button>
          <button type="button" id="mc-btn-cam" class="mc-action-btn" aria-label="Switch camera">CAM</button>
          <button type="button" id="mc-btn-eb" class="mc-action-btn danger" aria-label="Emergency brake">EMRG</button>
        </div>
        <div class="mc-slider-wrap throttle">
          <span class="mc-label">PWR</span>
          <input id="mc-throttle-slider" type="range" min="0" max="100" value="0" step="1" aria-label="Throttle slider" />
          <span class="mc-val" id="mc-throttle-val">0%</span>
        </div>
      </div>
    `;

    this.throttleInput = this.element.querySelector('#mc-throttle-slider') as HTMLInputElement;
    this.brakeInput = this.element.querySelector('#mc-brake-slider') as HTMLInputElement;
    this.throttleValEl = this.element.querySelector('#mc-throttle-val') as HTMLElement;
    this.brakeValEl = this.element.querySelector('#mc-brake-val') as HTMLElement;

    this.revButtons = {
      1: this.element.querySelector('#mc-rev-fwd') as HTMLButtonElement,
      0: this.element.querySelector('#mc-rev-neu') as HTMLButtonElement,
      [-1]: this.element.querySelector('#mc-rev-rev') as HTMLButtonElement,
    };

    this.throttleInput.addEventListener('input', () => {
      callbacks.onThrottleChange(Number(this.throttleInput.value) / 100);
    });
    this.brakeInput.addEventListener('input', () => {
      callbacks.onBrakeChange(Number(this.brakeInput.value) / 100);
    });

    for (const pos of [1, 0, -1] as ReverserPosition[]) {
      this.revButtons[pos].addEventListener('click', () => {
        callbacks.onReverserChange(pos);
      });
    }

    const hornBtn = this.element.querySelector('#mc-btn-horn') as HTMLButtonElement;
    const startHorn = (e: Event) => {
      e.preventDefault();
      hornBtn.classList.add('pressed');
      callbacks.onHornChange(true);
    };
    const endHorn = () => {
      hornBtn.classList.remove('pressed');
      callbacks.onHornChange(false);
    };
    hornBtn.addEventListener('pointerdown', startHorn);
    hornBtn.addEventListener('pointerup', endHorn);
    hornBtn.addEventListener('pointerleave', endHorn);
    hornBtn.addEventListener('pointercancel', endHorn);

    this.element.querySelector('#mc-btn-cam')?.addEventListener('click', () => {
      callbacks.onCycleCamera();
    });
    this.element.querySelector('#mc-btn-eb')?.addEventListener('click', () => {
      callbacks.onEmergencyBrake();
    });
  }

  public sync(
    throttle: number,
    brake: number,
    reverser: ReverserPosition,
    visible: boolean,
    swapSides: boolean
  ): void {
    this.element.classList.toggle('hidden', !visible);
    this.element.classList.toggle('swapped', swapSides);

    const tPct = Math.round(throttle * 100);
    const bPct = Math.round(brake * 100);
    if (document.activeElement !== this.throttleInput) {
      this.throttleInput.value = String(tPct);
    }
    if (document.activeElement !== this.brakeInput) {
      this.brakeInput.value = String(bPct);
    }
    this.throttleValEl.textContent = `${tPct}%`;
    this.brakeValEl.textContent = `${bPct}%`;

    for (const pos of [1, 0, -1] as ReverserPosition[]) {
      this.revButtons[pos].classList.toggle('active', pos === reverser);
    }
  }
}
