const STEP_MS = 50;
const MAX_STEPS = 5;

/** Runs the rules in fixed steps, whatever the screen speed. Lost time is dropped, never caught up. */
export class FixedLoop {
  paused = false;
  private last: number | null = null;
  private saved = 0;

  constructor(
    private readonly step: () => void,
    private readonly draw: (seconds: number) => void,
  ) {}

  frame(nowMs: number): void {
    const elapsed = this.last === null ? 0 : Math.max(0, nowMs - this.last);
    this.last = nowMs;
    if (!this.paused) {
      this.saved += elapsed;
      for (let i = 0; i < MAX_STEPS && this.saved >= STEP_MS; i++) {
        this.saved -= STEP_MS;
        this.step();
      }
      if (this.saved >= STEP_MS) this.saved = 0;
    }
    this.draw(Math.min(elapsed, STEP_MS * MAX_STEPS) / 1000);
  }
}
