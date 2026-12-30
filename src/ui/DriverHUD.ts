import type { CameraMode, ReverserPosition, TrainTelemetry } from '../core/types';
import { TrainPhysics } from '../trains/TrainPhysics';

export interface DriverHUDCallbacks {
  onThrottleChange: (value: number) => void;
  onBrakeChange: (value: number) => void;
  onReverserChange: (pos: ReverserPosition) => void;
  onHornChange: (active: boolean) => void;
  onToggleHeadlights: () => void;
  onEmergencyBrake: () => void;
  onSetCamera: (mode: CameraMode) => void;
  onCycleCamera: () => void;
  onPause: () => void;
}

const SPEED_MAX = 120;

export class DriverHUD {
  public readonly element: HTMLElement;
  private readonly toastEl: HTMLElement;
  private toastTimer: number | null = null;

  private readonly speedValueEl: HTMLElement;
  private readonly speedLimitEl: HTMLElement;
  private readonly needleEl: SVGGElement;
  private readonly stationCurrentEl: HTMLElement;
  private readonly stationNextEl: HTMLElement;
  private readonly stationDistEl: HTMLElement;
  private readonly signalLabelEl: HTMLElement;
  private readonly signalDistEl: HTMLElement;
  private readonly sigGreenEl: HTMLElement;
  private readonly sigYellowEl: HTMLElement;
  private readonly sigRedEl: HTMLElement;
  private readonly pipeBarEl: HTMLElement;
  private readonly pipeFillEl: HTMLElement;
  private readonly gradEl: HTMLElement;
  private readonly stopDistEl: HTMLElement;
  private readonly notchEl: HTMLElement;
  private readonly throttleInput: HTMLInputElement;
  private readonly brakeInput: HTMLInputElement;
  private readonly revValEl: HTMLElement;
  private readonly alertsEl: HTMLElement;
  private readonly lightBtn: HTMLButtonElement;
  private readonly ebBtn: HTMLButtonElement;
  private readonly camButtons: NodeListOf<HTMLButtonElement>;
  private readonly desktopDeck: HTMLElement;

  constructor(callbacks: DriverHUDCallbacks) {
    this.element = document.createElement('div');
    this.element.id = 'driver-hud';
    this.element.className = 'driver-hud hidden';

    this.element.innerHTML = `
      <header class="hud-top">
        <div class="hud-cluster station-cluster">
          <span class="hud-eyebrow" id="hud-current-station">READY TO DEPART</span>
          <div class="station-line">
            <strong id="hud-next-station">Midway Coastal Halt</strong>
            <span class="mono" id="hud-next-dist">1.22 km</span>
          </div>
        </div>

        <div class="hud-cluster signal-cluster">
          <div class="signal-head" aria-label="Next signal aspect">
            <span class="sig-lamp green" id="hud-sig-green"></span>
            <span class="sig-lamp yellow" id="hud-sig-yellow"></span>
            <span class="sig-lamp red" id="hud-sig-red"></span>
          </div>
          <div class="signal-meta">
            <span class="hud-eyebrow">SIG <strong id="hud-sig-label">N-DEP</strong></span>
            <span class="mono" id="hud-sig-dist">215 m</span>
          </div>
          <div class="limit-disc" title="Current speed limit">
            <span id="hud-speed-limit">40</span>
          </div>
        </div>

        <div class="hud-cluster cam-cluster">
          <div class="cam-pills" role="group" aria-label="Camera modes">
            <button type="button" class="cam-pill" data-cam="cab" id="cam-cab">Cab</button>
            <button type="button" class="cam-pill active" data-cam="chase" id="cam-chase">Chase</button>
            <button type="button" class="cam-pill" data-cam="orbit" id="cam-orbit">Orbit</button>
            <button type="button" class="cam-pill" data-cam="trackside" id="cam-trackside">Track</button>
            <button type="button" class="cam-pill" data-cam="passenger" id="cam-passenger">Pass</button>
          </div>
          <button type="button" id="hud-pause-btn" class="hud-pause-btn" aria-label="Pause simulation">Pause</button>
        </div>
      </header>

      <div class="hud-alerts" id="hud-alerts"></div>
      <div class="hud-toast hidden" id="hud-toast" role="status" aria-live="polite"></div>

      <footer class="hud-bottom">
        <div class="gauge-panel">
          <svg class="speedo-svg" viewBox="0 0 140 106" aria-hidden="true">
            <path d="M 18 90 A 56 56 0 1 1 122 90" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="10" stroke-linecap="round"/>
            <path d="M 18 90 A 56 56 0 1 1 122 90" fill="none" stroke="url(#speedoGrad)" stroke-width="4" stroke-dasharray="6 10" opacity="0.65"/>
            <defs>
              <linearGradient id="speedoGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="#35e06a"/>
                <stop offset="68%" stop-color="#f2b705"/>
                <stop offset="100%" stop-color="#ff3b30"/>
              </linearGradient>
            </defs>
            <g id="hud-speedo-needle" transform="translate(70,74) rotate(-122)">
              <line x1="0" y1="8" x2="0" y2="-48" stroke="#f2b705" stroke-width="3.2" stroke-linecap="round"/>
              <circle cx="0" cy="0" r="6" fill="#dce4ec"/>
            </g>
          </svg>
          <div class="speedo-readout">
            <span class="mono speed-num" id="hud-speed-value">0</span>
            <span class="speed-unit">km/h</span>
          </div>
          <div class="sub-metrics">
            <span>GRAD <strong class="mono" id="hud-grad">0.0%</strong></span>
            <span>STOP <strong class="mono" id="hud-stop-dist">0 m</strong></span>
          </div>
        </div>

        <div class="desktop-deck" id="hud-desktop-deck">
          <div class="lever-block">
            <div class="lever-head">
              <span>THROTTLE</span>
              <strong class="mono" id="hud-notch">N0</strong>
            </div>
            <input id="hud-throttle-slider" type="range" min="0" max="100" value="0" step="1" aria-label="Throttle control" />
          </div>

          <div class="lever-block brake-block">
            <div class="lever-head">
              <span>BRAKE PIPE</span>
              <strong class="mono" id="hud-pipe-bar">5.0 bar</strong>
            </div>
            <input id="hud-brake-slider" type="range" min="0" max="100" value="35" step="1" aria-label="Brake control" />
            <div class="pipe-meter"><div class="pipe-fill" id="hud-pipe-fill"></div></div>
          </div>

          <div class="switch-row">
            <div class="rev-switch" role="group" aria-label="Reverser">
              <button type="button" id="hud-rev-back" aria-label="Reverse">&lt;</button>
              <span class="mono" id="hud-rev-val">FWD</span>
              <button type="button" id="hud-rev-fwd" aria-label="Forward">&gt;</button>
            </div>
            <button type="button" id="hud-btn-horn" class="deck-btn">Horn</button>
            <button type="button" id="hud-btn-light" class="deck-btn active">Lights</button>
            <button type="button" id="hud-btn-eb" class="deck-btn danger">Emergency</button>
          </div>
        </div>
      </footer>
    `;

    this.toastEl = this.element.querySelector('#hud-toast') as HTMLElement;
    this.speedValueEl = this.element.querySelector('#hud-speed-value') as HTMLElement;
    this.speedLimitEl = this.element.querySelector('#hud-speed-limit') as HTMLElement;
    this.needleEl = this.element.querySelector('#hud-speedo-needle') as unknown as SVGGElement;
    this.stationCurrentEl = this.element.querySelector('#hud-current-station') as HTMLElement;
    this.stationNextEl = this.element.querySelector('#hud-next-station') as HTMLElement;
    this.stationDistEl = this.element.querySelector('#hud-next-dist') as HTMLElement;
    this.signalLabelEl = this.element.querySelector('#hud-sig-label') as HTMLElement;
    this.signalDistEl = this.element.querySelector('#hud-sig-dist') as HTMLElement;
    this.sigGreenEl = this.element.querySelector('#hud-sig-green') as HTMLElement;
    this.sigYellowEl = this.element.querySelector('#hud-sig-yellow') as HTMLElement;
    this.sigRedEl = this.element.querySelector('#hud-sig-red') as HTMLElement;
    this.pipeBarEl = this.element.querySelector('#hud-pipe-bar') as HTMLElement;
    this.pipeFillEl = this.element.querySelector('#hud-pipe-fill') as HTMLElement;
    this.gradEl = this.element.querySelector('#hud-grad') as HTMLElement;
    this.stopDistEl = this.element.querySelector('#hud-stop-dist') as HTMLElement;
    this.notchEl = this.element.querySelector('#hud-notch') as HTMLElement;
    this.throttleInput = this.element.querySelector('#hud-throttle-slider') as HTMLInputElement;
    this.brakeInput = this.element.querySelector('#hud-brake-slider') as HTMLInputElement;
    this.revValEl = this.element.querySelector('#hud-rev-val') as HTMLElement;
    this.alertsEl = this.element.querySelector('#hud-alerts') as HTMLElement;
    this.lightBtn = this.element.querySelector('#hud-btn-light') as HTMLButtonElement;
    this.ebBtn = this.element.querySelector('#hud-btn-eb') as HTMLButtonElement;
    this.camButtons = this.element.querySelectorAll('.cam-pill');
    this.desktopDeck = this.element.querySelector('#hud-desktop-deck') as HTMLElement;

    this.throttleInput.addEventListener('input', () => {
      callbacks.onThrottleChange(Number(this.throttleInput.value) / 100);
    });
    this.brakeInput.addEventListener('input', () => {
      callbacks.onBrakeChange(Number(this.brakeInput.value) / 100);
    });

    this.element.querySelector('#hud-rev-back')?.addEventListener('click', () => {
      const next: ReverserPosition =
        this.revValEl.textContent === 'FWD' ? 0 : -1;
      callbacks.onReverserChange(next);
    });
    this.element.querySelector('#hud-rev-fwd')?.addEventListener('click', () => {
      const next: ReverserPosition =
        this.revValEl.textContent === 'REV' ? 0 : 1;
      callbacks.onReverserChange(next);
    });

    const hornBtn = this.element.querySelector('#hud-btn-horn') as HTMLButtonElement;
    const hOn = (e: Event) => {
      e.preventDefault();
      hornBtn.classList.add('pressed');
      callbacks.onHornChange(true);
    };
    const hOff = () => {
      hornBtn.classList.remove('pressed');
      callbacks.onHornChange(false);
    };
    hornBtn.addEventListener('pointerdown', hOn);
    hornBtn.addEventListener('pointerup', hOff);
    hornBtn.addEventListener('pointerleave', hOff);
    hornBtn.addEventListener('pointercancel', hOff);

    this.lightBtn.addEventListener('click', () => callbacks.onToggleHeadlights());
    this.ebBtn.addEventListener('click', () => callbacks.onEmergencyBrake());
    this.element.querySelector('#hud-pause-btn')?.addEventListener('click', () => callbacks.onPause());

    this.camButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.cam as CameraMode;
        callbacks.onSetCamera(mode);
      });
    });
  }

  public show(): void {
    this.element.classList.remove('hidden');
  }

  public hide(): void {
    this.element.classList.add('hidden');
  }

  public setOpacity(opacity: number): void {
    this.element.style.setProperty('--hud-opacity', String(opacity));
  }

  public setMobileMode(active: boolean): void {
    this.desktopDeck.classList.toggle('hidden', active);
  }

  public showToast(message: string, tone: 'info' | 'success' | 'warn' = 'info'): void {
    this.toastEl.textContent = message;
    this.toastEl.className = `hud-toast ${tone}`;
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.add('hidden');
    }, 3400);
  }

  public update(t: TrainTelemetry, cameraMode: CameraMode, throttle: number): void {
    const speedRounded = Math.round(t.speedKmh);
    this.speedValueEl.textContent = String(speedRounded);
    this.speedLimitEl.textContent = String(t.speedLimitKmh);

    // Map 0..120 km/h to needle angle -122..+122 deg
    const frac = Math.min(1, t.speedKmh / SPEED_MAX);
    const angle = -122 + frac * 244;
    this.needleEl.setAttribute('transform', `translate(70,74) rotate(${angle.toFixed(1)})`);

    this.stationCurrentEl.textContent = t.currentStation
      ? `AT ${t.currentStation.toUpperCase()}`
      : 'IN TRANSIT';
    this.stationNextEl.textContent = t.nextStationName;
    this.stationDistEl.textContent =
      t.distanceToNextStationM >= 1000
        ? `${(t.distanceToNextStationM / 1000).toFixed(2)} km`
        : `${Math.round(t.distanceToNextStationM)} m`;

    this.signalLabelEl.textContent = t.nextSignalLabel;
    this.signalDistEl.textContent = `${Math.round(t.nextSignalDistanceM)} m`;
    this.sigGreenEl.classList.toggle('lit', t.nextSignalAspect === 'clear');
    this.sigYellowEl.classList.toggle('lit', t.nextSignalAspect === 'caution');
    this.sigRedEl.classList.toggle('lit', t.nextSignalAspect === 'stop');

    this.pipeBarEl.textContent = `${t.brakePipePressureBar.toFixed(1)} bar`;
    this.pipeFillEl.style.width = `${Math.min(100, (t.brakePipePressureBar / 5.0) * 100)}%`;
    this.gradEl.textContent = `${t.gradientPercent >= 0 ? '+' : ''}${t.gradientPercent.toFixed(1)}%`;
    this.stopDistEl.textContent = `${Math.round(t.stoppingDistanceM)} m`;
    this.notchEl.textContent = `N${t.throttleNotch}`;
    this.revValEl.textContent = TrainPhysics.formatReverser(t.reverser);

    if (document.activeElement !== this.throttleInput) {
      this.throttleInput.value = String(Math.round(throttle * 100));
    }
    if (document.activeElement !== this.brakeInput) {
      this.brakeInput.value = String(Math.round(t.brakeBar * 100));
    }

    this.lightBtn.classList.toggle('active', t.headlights);
    this.ebBtn.classList.toggle('active', t.emergencyBrake);
    this.ebBtn.textContent = t.emergencyBrake ? 'Release EMRG' : 'Emergency';

    this.camButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.cam === cameraMode);
    });

    // Dynamic alert pills
    const alerts: string[] = [];
    if (t.emergencyBrake) alerts.push('<span class="alert-pill red">EMERGENCY BRAKE</span>');
    if (t.wheelSlip) alerts.push('<span class="alert-pill amber">WHEEL SLIP</span>');
    if (t.speeding) alerts.push('<span class="alert-pill red">OVER SPEED LIMIT</span>');
    if (t.crossingWarning) alerts.push('<span class="alert-pill amber">LEVEL CROSSING — HORN</span>');
    if (t.atBufferStop) alerts.push('<span class="alert-pill amber">BUFFER STOP</span>');
    this.alertsEl.innerHTML = alerts.join('');
  }
}
