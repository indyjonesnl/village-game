export type Volume = 'music' | 'sound';
const KEY = 'village-game:settings';
export const VOLUME_STEPS = [0, 0.2, 0.4, 0.7, 1];

/** Volumes, remembered on this computer when the browser allows it. */
export class Settings {
  music = 0.4;
  sound = 0.7;

  constructor() {
    try {
      const stored = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown> | null;
      for (const kind of ['music', 'sound'] as const) {
        const value = stored?.[kind];
        if (typeof value === 'number' && value >= 0 && value <= 1) this[kind] = value;
      }
    } catch {
      // Private windows may refuse storage; the defaults are fine.
    }
  }

  set(kind: Volume, value: number): void {
    this[kind] = value;
    try {
      localStorage.setItem(KEY, JSON.stringify({ music: this.music, sound: this.sound }));
    } catch {
      // Not remembered, but it works for now.
    }
  }

  /** One step louder, and from the loudest back to silent. */
  cycle(kind: Volume): void {
    const next = VOLUME_STEPS.findIndex((step) => step > this[kind] + 0.001);
    this.set(kind, VOLUME_STEPS[next < 0 ? 0 : next]!);
  }
}
