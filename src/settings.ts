import { defaultKeys, type Keys, readKeys } from './input/bindings';

export type Volume = 'music' | 'sound';
const KEY = 'village-game:settings';
export const VOLUME_STEPS = [0, 0.2, 0.4, 0.7, 1];

/** Volumes and keys, remembered on this computer when the browser allows it. */
export class Settings {
  music = 0.4;
  sound = 0.7;
  keys: Keys = defaultKeys();

  constructor() {
    try {
      const stored = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown> | null;
      for (const kind of ['music', 'sound'] as const) {
        const value = stored?.[kind];
        if (typeof value === 'number' && value >= 0 && value <= 1) this[kind] = value;
      }
      this.keys = readKeys(stored?.keys);
    } catch {
      // Private windows may refuse storage; the defaults are fine.
    }
  }

  private save(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify({ music: this.music, sound: this.sound, keys: this.keys }));
    } catch {
      // Not remembered, but it works for now.
    }
  }

  set(kind: Volume, value: number): void {
    this[kind] = value;
    this.save();
  }

  setKeys(keys: Keys): void {
    this.keys = keys;
    this.save();
  }

  /** One step louder, and from the loudest back to silent. */
  cycle(kind: Volume): void {
    const next = VOLUME_STEPS.findIndex((step) => step > this[kind] + 0.001);
    this.set(kind, VOLUME_STEPS[next < 0 ? 0 : next]!);
  }
}
