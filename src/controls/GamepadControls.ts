/**
 * Optional HTML5 Gamepad API polling for analog throttle/brake triggers
 * and face buttons on desktop/mobile controllers.
 */
export interface GamepadActions {
  onThrottleAdjust: (delta: number) => void;
  onBrakeAdjust: (delta: number) => void;
  onHornChange: (active: boolean) => void;
  onCycleCamera: () => void;
  onEmergencyBrake: () => void;
}

export class GamepadControls {
  private readonly actions: GamepadActions;
  private lastCamBtn = false;
  private lastEbBtn = false;

  constructor(actions: GamepadActions) {
    this.actions = actions;
  }

  public update(dt: number): void {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    const gp = pads[0];
    if (!gp) return;

    // Right trigger (7) = throttle up, Left trigger (6) = brake up
    const rt = gp.buttons[7]?.value ?? 0;
    const lt = gp.buttons[6]?.value ?? 0;
    if (rt > 0.08) this.actions.onThrottleAdjust(rt * dt * 0.9);
    if (lt > 0.08) this.actions.onBrakeAdjust(lt * dt * 0.9);

    // Left stick vertical axis for fine throttle/brake control
    const stickY = gp.axes[1] ?? 0;
    if (stickY < -0.22) this.actions.onThrottleAdjust(-stickY * dt * 0.65);
    if (stickY > 0.22) this.actions.onBrakeAdjust(stickY * dt * 0.65);

    // A button (0) = horn
    this.actions.onHornChange(Boolean(gp.buttons[0]?.pressed));

    // Y button (3) = cycle camera
    const camPressed = Boolean(gp.buttons[3]?.pressed);
    if (camPressed && !this.lastCamBtn) this.actions.onCycleCamera();
    this.lastCamBtn = camPressed;

    // B button (1) = emergency brake
    const ebPressed = Boolean(gp.buttons[1]?.pressed);
    if (ebPressed && !this.lastEbBtn) this.actions.onEmergencyBrake();
    this.lastEbBtn = ebPressed;
  }
}
