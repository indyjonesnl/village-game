/** Without any input for this long, everyone has walked away and the screen may go dark. */
export const PLAY_MINUTES = 20;
const RETRY_MS = 5000;

interface Lock {
  release(): Promise<void>;
  addEventListener(type: 'release', listener: () => void): void;
}

/** The part of `navigator.wakeLock` that is used here. */
export interface WakeLockSource {
  request(type: 'screen'): Promise<Lock>;
}

/**
 * Keeps the screen on while someone plays. Computers do not count a controller as activity,
 * so without this they go dark and lock in the middle of a game.
 */
export class StayAwake {
  private lastPlayed: number | null = null;
  private lock: Lock | null = null;
  private asking = false;
  private retryAt = -Infinity;

  constructor(private readonly source: WakeLockSource | undefined) {}

  /** Somebody pressed a button or steered. */
  played(nowMs: number): void {
    this.lastPlayed = nowMs;
  }

  /** Called every frame. A browser only gives the lock to a visible window, and takes it back when that is hidden. */
  update(nowMs: number, visible: boolean): void {
    const wanted = this.lastPlayed !== null && nowMs - this.lastPlayed <= PLAY_MINUTES * 60_000;
    if (!wanted) {
      const lock = this.lock;
      this.lock = null;
      void lock?.release().catch(() => {});
    } else if (visible && !this.lock && !this.asking && nowMs >= this.retryAt) void this.ask(nowMs);
  }

  private async ask(nowMs: number): Promise<void> {
    if (!this.source) return;
    this.asking = true;
    this.retryAt = nowMs + RETRY_MS;
    try {
      const lock = await this.source.request('screen');
      this.lock = lock;
      lock.addEventListener('release', () => {
        if (this.lock === lock) this.lock = null;
      });
    } catch (error) {
      console.warn('The screen may go dark', error);
    } finally {
      this.asking = false;
    }
  }
}
