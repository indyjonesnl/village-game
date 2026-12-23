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
  next(night: boolean, party = false): { notes: Note[]; seconds: number } {
    const notes: Note[] = [];
    const bar = Math.floor(this.beat / 8);
    if (this.beat % 8 === 0) notes.push({ wave: 'sine', from: BASS[bar % 4]!, at: 0, length: 2.6, gain: 0.3 });
    if (this.beat % 8 === 4) notes.push({ wave: 'sine', from: BASS[bar % 4]! * 1.5, at: 0, length: 1.4, gain: 0.16 });
    const resting = bar % 8 === 7;
    if (!resting && this.random() < (party ? 0.95 : night ? 0.4 : 0.68)) {
      this.place = Math.max(0, Math.min(SCALE.length - 1, this.place + Math.floor(this.random() * 5) - 2));
      notes.push({ wave: 'triangle', from: SCALE[this.place]!, at: 0, length: party ? 0.4 : night ? 1.3 : 0.8, gain: party ? 0.28 : 0.2 });
    }
    // A music player keeps time, so there is something to dance to.
    if (party) notes.push(this.beat % 2 ? { wave: 'noise', from: 5000, to: 3000, at: 0, length: 0.05, gain: 0.12 } : { wave: 'sine', from: 130, to: 60, at: 0, length: 0.12, gain: 0.4 });
    this.beat++;
    return { notes, seconds: party ? BEAT * 0.62 : night ? BEAT * 1.35 : BEAT };
  }
}
