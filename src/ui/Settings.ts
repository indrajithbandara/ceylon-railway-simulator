import type { GameSettings, GraphicsQuality, WeatherCondition } from '../core/types';

export interface SettingsCallbacks {
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export class SettingsUI {
  public readonly element: HTMLElement;
  private current: GameSettings;
  private readonly qualitySelect: HTMLSelectElement;
  private readonly weatherSelect: HTMLSelectElement;
  private readonly timeInput: HTMLInputElement;
  private readonly timeLabel: HTMLElement;
  private readonly soundToggle: HTMLInputElement;
  private readonly volumeInput: HTMLInputElement;
  private readonly mobileSelect: HTMLSelectElement;
  private readonly swapToggle: HTMLInputElement;
  private readonly opacityInput: HTMLInputElement;

  constructor(initial: GameSettings, callbacks: SettingsCallbacks) {
    this.current = { ...initial };
    this.element = document.createElement('div');
    this.element.id = 'settings-modal';
    this.element.className = 'modal-overlay hidden';
    this.element.setAttribute('role', 'dialog');
    this.element.setAttribute('aria-modal', 'true');

    this.element.innerHTML = `
      <div class="modal-card settings-card">
        <div class="modal-header">
          <h2>Simulation Settings</h2>
          <button type="button" id="settings-close" class="icon-btn" aria-label="Close settings">&times;</button>
        </div>
        <div class="modal-body settings-grid">
          <label class="setting-row">
            <span>Graphics Quality</span>
            <select id="set-quality">
              <option value="low">Low (Mobile Battery)</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="ultra">Ultra</option>
            </select>
          </label>
          <label class="setting-row">
            <span>Weather</span>
            <select id="set-weather">
              <option value="clear">Clear Coastal Sun</option>
              <option value="overcast">Overcast Monsoon</option>
              <option value="rain">Rain (Wet Rails)</option>
            </select>
          </label>
          <label class="setting-row column">
            <div class="setting-label-line">
              <span>Time of Day</span>
              <strong class="mono" id="set-time-val">10:12</strong>
            </div>
            <input id="set-time" type="range" min="5" max="21.5" step="0.25" />
          </label>
          <label class="setting-row">
            <span>Web Audio Sound</span>
            <input id="set-sound" type="checkbox" />
          </label>
          <label class="setting-row column">
            <div class="setting-label-line">
              <span>Master Volume</span>
              <strong class="mono" id="set-volume-val">65%</strong>
            </div>
            <input id="set-volume" type="range" min="0" max="100" step="1" />
          </label>
          <label class="setting-row">
            <span>Touch Controls</span>
            <select id="set-mobile">
              <option value="auto">Auto (Touch Devices)</option>
              <option value="always">Always Show</option>
              <option value="hidden">Hidden</option>
            </select>
          </label>
          <label class="setting-row">
            <span>Swap Mobile Control Sides</span>
            <input id="set-swap" type="checkbox" />
          </label>
          <label class="setting-row column">
            <div class="setting-label-line">
              <span>HUD Opacity</span>
              <strong class="mono" id="set-opacity-val">92%</strong>
            </div>
            <input id="set-opacity" type="range" min="60" max="100" step="2" />
          </label>
        </div>
        <div class="modal-footer">
          <button type="button" id="settings-done" class="menu-btn primary compact">Save &amp; Close</button>
        </div>
      </div>
    `;

    this.qualitySelect = this.element.querySelector('#set-quality') as HTMLSelectElement;
    this.weatherSelect = this.element.querySelector('#set-weather') as HTMLSelectElement;
    this.timeInput = this.element.querySelector('#set-time') as HTMLInputElement;
    this.timeLabel = this.element.querySelector('#set-time-val') as HTMLElement;
    this.soundToggle = this.element.querySelector('#set-sound') as HTMLInputElement;
    this.volumeInput = this.element.querySelector('#set-volume') as HTMLInputElement;
    const volumeLabel = this.element.querySelector('#set-volume-val') as HTMLElement;
    this.mobileSelect = this.element.querySelector('#set-mobile') as HTMLSelectElement;
    this.swapToggle = this.element.querySelector('#set-swap') as HTMLInputElement;
    this.opacityInput = this.element.querySelector('#set-opacity') as HTMLInputElement;
    const opacityLabel = this.element.querySelector('#set-opacity-val') as HTMLElement;

    const emit = () => {
      this.current = {
        ...this.current,
        graphicsQuality: this.qualitySelect.value as GraphicsQuality,
        weather: this.weatherSelect.value as WeatherCondition,
        timeOfDayHours: Number(this.timeInput.value),
        soundEnabled: this.soundToggle.checked,
        masterVolume: Number(this.volumeInput.value) / 100,
        showMobileControls: this.mobileSelect.value as GameSettings['showMobileControls'],
        mobileSwapSides: this.swapToggle.checked,
        hudOpacity: Number(this.opacityInput.value) / 100,
      };
      this.timeLabel.textContent = this.formatTime(this.current.timeOfDayHours);
      volumeLabel.textContent = `${Math.round(this.current.masterVolume * 100)}%`;
      opacityLabel.textContent = `${Math.round(this.current.hudOpacity * 100)}%`;
      callbacks.onChange({ ...this.current });
    };

    [
      this.qualitySelect,
      this.weatherSelect,
      this.timeInput,
      this.soundToggle,
      this.volumeInput,
      this.mobileSelect,
      this.swapToggle,
      this.opacityInput,
    ].forEach((el) => {
      el.addEventListener('input', emit);
      el.addEventListener('change', emit);
    });

    const close = () => {
      this.hide();
      callbacks.onClose();
    };
    this.element.querySelector('#settings-close')?.addEventListener('click', close);
    this.element.querySelector('#settings-done')?.addEventListener('click', close);
    this.element.addEventListener('click', (e) => {
      if (e.target === this.element) close();
    });

    this.sync(initial);
    volumeLabel.textContent = `${Math.round(initial.masterVolume * 100)}%`;
    opacityLabel.textContent = `${Math.round(initial.hudOpacity * 100)}%`;
  }

  private formatTime(hours: number): string {
    const h = Math.floor(hours);
    const m = Math.round((hours - h) * 60);
    return `${String(h).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  }

  public sync(settings: GameSettings): void {
    this.current = { ...settings };
    this.qualitySelect.value = settings.graphicsQuality;
    this.weatherSelect.value = settings.weather;
    this.timeInput.value = String(settings.timeOfDayHours);
    this.timeLabel.textContent = this.formatTime(settings.timeOfDayHours);
    this.soundToggle.checked = settings.soundEnabled;
    this.volumeInput.value = String(Math.round(settings.masterVolume * 100));
    this.mobileSelect.value = settings.showMobileControls;
    this.swapToggle.checked = settings.mobileSwapSides;
    this.opacityInput.value = String(Math.round(settings.hudOpacity * 100));
  }

  public show(): void {
    this.element.classList.remove('hidden');
  }

  public hide(): void {
    this.element.classList.add('hidden');
  }
}
