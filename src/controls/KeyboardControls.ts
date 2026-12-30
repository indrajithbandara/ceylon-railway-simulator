import type { CameraMode } from '../core/types';

export interface KeyboardActions {
  onThrottleAdjust: (delta: number) => void;
  onBrakeAdjust: (delta: number) => void;
  onReverserStep: (dir: 1 | -1) => void;
  onHornChange: (active: boolean) => void;
  onToggleHeadlights: () => void;
  onEmergencyBrake: () => void;
  onCycleCamera: () => void;
  onSetCamera: (mode: CameraMode) => void;
  onTogglePause: () => void;
}

export class KeyboardControls {
  private readonly keysDown = new Set<string>();
  private readonly actions: KeyboardActions;
  private enabled = false;

  private readonly onKeyDown = (e: KeyboardEvent) => {
    if (!this.enabled) return;
    const code = e.code;

    if (
      [
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'Space',
      ].includes(code)
    ) {
      e.preventDefault();
    }

    if (code === 'KeyP' || code === 'Escape') {
      if (!e.repeat) this.actions.onTogglePause();
      return;
    }

    if (code === 'KeyH') {
      this.actions.onHornChange(true);
    }

    if (!e.repeat) {
      if (code === 'KeyQ') this.actions.onReverserStep(-1);
      if (code === 'KeyE') this.actions.onReverserStep(1);
      if (code === 'KeyL') this.actions.onToggleHeadlights();
      if (code === 'Space' || code === 'KeyX') this.actions.onEmergencyBrake();
      if (code === 'KeyC') this.actions.onCycleCamera();
      if (code === 'Digit1') this.actions.onSetCamera('cab');
      if (code === 'Digit2') this.actions.onSetCamera('chase');
      if (code === 'Digit3') this.actions.onSetCamera('orbit');
      if (code === 'Digit4') this.actions.onSetCamera('trackside');
      if (code === 'Digit5') this.actions.onSetCamera('passenger');
    }

    this.keysDown.add(code);
  };

  private readonly onKeyUp = (e: KeyboardEvent) => {
    this.keysDown.delete(e.code);
    if (e.code === 'KeyH') {
      this.actions.onHornChange(false);
    }
  };

  constructor(actions: KeyboardActions) {
    this.actions = actions;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.keysDown.clear();
      this.actions.onHornChange(false);
    }
  }

  public update(dt: number): void {
    if (!this.enabled) return;
    const rate = 0.72 * dt;
    if (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp')) {
      this.actions.onThrottleAdjust(rate);
    }
    if (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown')) {
      this.actions.onThrottleAdjust(-rate);
    }
    if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) {
      this.actions.onBrakeAdjust(rate);
    }
    if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) {
      this.actions.onBrakeAdjust(-rate);
    }
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
  }
}
