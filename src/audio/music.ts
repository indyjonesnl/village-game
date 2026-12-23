import type { Note } from './sounds';

const SCALE = [262, 294, 330, 392, 440, 523, 587, 659];
const BASS = [131, 98, 110, 87];
const BEAT = 0.42;

/** A gentle tune that wanders over five notes and never quite repeats. */
export class Tune {
  private beat = 0;
  private place = 3;

  constructor(private readonly random: () => number = Math.random) {}

  /** The notes of the next beat; `at` counts from the start of that beat. */
  next(night: boolean): { notes: Note[]; seconds: number } {
    const notes: Note[] = [];
    const bar = Math.floor(this.beat / 8);
    if (this.beat % 8 === 0) notes.push({ wave: 'sine', from: BASS[bar % 4]!, at: 0, length: 2.6, gain: 0.3 });
    if (this.beat % 8 === 4) notes.push({ wave: 'sine', from: BASS[bar % 4]! * 1.5, at: 0, length: 1.4, gain: 0.16 });
    const resting = bar % 8 === 7;
    if (!resting && this.random() < (night ? 0.4 : 0.68)) {
      this.place = Math.max(0, Math.min(SCALE.length - 1, this.place + Math.floor(this.random() * 5) - 2));
      notes.push({ wave: 'triangle', from: SCALE[this.place]!, at: 0, length: night ? 1.3 : 0.8, gain: 0.2 });
    }
    this.beat++;
    return { notes, seconds: night ? BEAT * 1.35 : BEAT };
  }
}
