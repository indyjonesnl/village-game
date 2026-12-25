import { Tune } from './music';
import { type Note, SOUNDS, type SoundName } from './sounds';

const MAX_SOUNDS = 12;
const LOOK_AHEAD = 0.3;
const VOICES: Record<string, number> = { shopkeeper: 210, gardener: 150, child: 380, newcomer: 260, baker: 180, curator: 300, florist: 330, teacher: 235, smith: 165 };

/** Makes every sound itself, so there is nothing to download. Silent until the first button press. */
export class AudioEngine {
  private context: AudioContext | null = null;
  private broken = false;
  private playing = 0;
  private noise: AudioBuffer | null = null;
  private musicGain: GainNode | null = null;
  private nextBeat = 0;
  private readonly tune = new Tune();

  constructor(
    private readonly volumes: { readonly music: number; readonly sound: number },
    private readonly makeContext: () => AudioContext = () => new AudioContext(),
  ) {}

  /** Browsers allow sound only after a button press, so call this on every one. */
  unlock(): void {
    if (this.broken) return;
    try {
      this.context ??= this.makeContext();
      if (this.context.state === 'suspended') void this.context.resume().catch(() => {});
    } catch (error) {
      console.warn('No sound', error);
      this.broken = true;
    }
  }

  /** The tab is visible again. Does nothing before the first button press. */
  wake(): void {
    if (this.context) this.unlock();
  }

  sleep(): void {
    void this.context?.suspend().catch(() => {});
  }

  play(name: SoundName): void {
    const { context } = this;
    if (context?.state !== 'running' || this.volumes.sound === 0 || this.playing >= MAX_SOUNDS) return;
    this.playing++;
    const gain = context.createGain();
    gain.gain.value = this.volumes.sound;
    gain.connect(context.destination);
    const notes = SOUNDS[name];
    const last = notes.reduce((a, b) => (a.at + a.length > b.at + b.length ? a : b));
    for (const note of notes) {
      const source = this.sing(note, context.currentTime, gain);
      if (note !== last) continue;
      source.onended = () => {
        this.playing--;
        gain.disconnect();
      };
    }
  }

  /** Cheerful nonsense, each villager in their own voice. */
  babble(villager: string): void {
    const { context } = this;
    if (context?.state !== 'running' || this.volumes.sound === 0) return;
    const gain = context.createGain();
    gain.gain.value = this.volumes.sound * 0.6;
    const mouth = context.createBiquadFilter();
    mouth.type = 'lowpass';
    mouth.frequency.value = 1400;
    mouth.connect(gain);
    gain.connect(context.destination);
    const voice = VOICES[villager] ?? 220;
    for (let i = 0; i < 6; i++) {
      const pitch = voice * (0.85 + Math.random() * 0.45);
      this.sing({ wave: 'sawtooth', from: pitch, to: pitch * (0.9 + Math.random() * 0.3), at: 0.12 + i * 0.11, length: 0.09, gain: 0.3 }, context.currentTime, mouth);
    }
  }

  /** Call every frame: keeps the music going a little ahead of time. */
  update(night: boolean, party = false): void {
    const { context } = this;
    if (!context || context.state !== 'running') return;
    if (!this.musicGain) {
      this.musicGain = context.createGain();
      this.musicGain.gain.value = 0;
      this.musicGain.connect(context.destination);
    }
    this.musicGain.gain.setTargetAtTime(this.volumes.music * (night ? 0.55 : 0.8), context.currentTime, 0.4);
    if (this.volumes.music === 0) return;
    this.nextBeat = Math.max(this.nextBeat, context.currentTime + 0.05);
    while (this.nextBeat < context.currentTime + LOOK_AHEAD) {
      const { notes, seconds } = this.tune.next(night, party);
      for (const note of notes) this.sing(note, this.nextBeat, this.musicGain);
      this.nextBeat += seconds;
    }
  }

  private sing(note: Note, start: number, into: AudioNode): AudioScheduledSourceNode {
    const context = this.context!;
    const from = start + note.at;
    const until = from + note.length;
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0.0001, from);
    envelope.gain.linearRampToValueAtTime(note.gain, from + Math.min(0.02, note.length / 4));
    envelope.gain.exponentialRampToValueAtTime(0.0001, until);
    envelope.connect(into);
    if (note.wave === 'noise') {
      const source = context.createBufferSource();
      source.buffer = this.noise ??= this.makeNoise(context);
      source.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(note.from, from);
      filter.frequency.exponentialRampToValueAtTime(note.to ?? note.from, until);
      source.connect(filter);
      filter.connect(envelope);
      source.start(from);
      source.stop(until);
      return source;
    }
    const source = context.createOscillator();
    source.type = note.wave;
    source.frequency.setValueAtTime(note.from, from);
    if (note.to) source.frequency.exponentialRampToValueAtTime(note.to, until);
    source.connect(envelope);
    source.start(from);
    source.stop(until);
    return source;
  }

  private makeNoise(context: AudioContext): AudioBuffer {
    const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    return buffer;
  }
}
