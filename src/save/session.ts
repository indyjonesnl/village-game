import type { World } from '../sim/types';
import { readSave, type SaveFile } from './format';
import type { SaveSlot, SaveStore } from './store';

const INTERVAL_MS = 30_000;
export type SaveStatus = 'saved' | 'saving' | 'notSaving';

/** Keeps one village saved while it is being played. Trouble is reported, never thrown. */
export class SaveSession {
  status: SaveStatus;
  private listeners: ((status: SaveStatus) => void)[] = [];
  private lastTry: number | null = null;
  private waiting: SaveFile | null = null;
  private running: Promise<void> | null = null;

  constructor(
    private readonly store: SaveStore | null,
    private readonly slot: SaveSlot,
    private readonly takePicture: () => string,
  ) {
    this.status = store ? 'saved' : 'notSaving';
  }

  onStatus(listener: (status: SaveStatus) => void): void {
    this.listeners.push(listener);
  }

  /** Call often; saves every 30 seconds. */
  tick(world: World, now: number): void {
    if (this.lastTry === null) this.lastTry = now;
    else if (now - this.lastTry >= INTERVAL_MS) void this.saveNow(world, now);
  }

  saveNow(world: World, now: number): Promise<void> {
    this.lastTry = now;
    if (!this.store) return Promise.resolve();
    this.waiting = {
      format: 'village-game',
      version: 1,
      savedAt: now,
      picture: this.takePicture(),
      world: structuredClone(world),
    };
    this.running ??= this.work(this.store).finally(() => (this.running = null));
    return this.running;
  }

  private async work(store: SaveStore): Promise<void> {
    while (this.waiting) {
      const file = this.waiting;
      this.waiting = null;
      this.setStatus('saving');
      try {
        // Never write what could not be opened again.
        readSave(file);
        await store.save(this.slot, file);
        this.setStatus('saved');
      } catch (error) {
        console.warn('Saving failed', error);
        this.setStatus('notSaving');
      }
    }
  }

  private setStatus(status: SaveStatus): void {
    if (this.status === status) return;
    this.status = status;
    for (const listener of this.listeners) listener(status);
  }
}

/** True for the first window; held until that window closes. */
export function acquireWindowLock(): Promise<boolean> {
  if (!navigator.locks) return Promise.resolve(true);
  return new Promise((resolve) => {
    navigator.locks
      .request('village-game', { ifAvailable: true }, (lock) => {
        resolve(lock !== null);
        return lock ? new Promise<never>(() => {}) : undefined;
      })
      .catch(() => resolve(true));
  });
}
