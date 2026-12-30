export type TickCallback = (dt: number) => void;

/**
 * Fixed-timestep simulation loop decoupled from variable display refresh rates.
 */
export class GameLoop {
  private readonly fixedDt = 1 / 60;
  private readonly onFixedTick: TickCallback;
  private readonly onRender: TickCallback;
  private rafId: number | null = null;
  private lastTimestamp = 0;
  private accumulator = 0;
  private running = false;

  constructor(onFixedTick: TickCallback, onRender: TickCallback) {
    this.onFixedTick = onFixedTick;
    this.onRender = onRender;
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.frame);
  }

  public stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private readonly frame = (timestamp: number): void => {
    if (!this.running) return;
    const elapsed = Math.min(0.05, Math.max(0, (timestamp - this.lastTimestamp) / 1000));
    this.lastTimestamp = timestamp;
    this.accumulator += elapsed;

    while (this.accumulator >= this.fixedDt) {
      this.onFixedTick(this.fixedDt);
      this.accumulator -= this.fixedDt;
    }

    this.onRender(elapsed);
    this.rafId = requestAnimationFrame(this.frame);
  };
}
