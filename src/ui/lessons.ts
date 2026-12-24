import { TEXT } from '../data/en';
import type { Question } from '../sim/lessons';
import type { ProductId } from '../sim/types';
import type { SoundName } from '../audio/sounds';
import { animate, el, picture } from './dom';
import { icon, type IconName } from './icons';
import { MenuGrid, type MenuItem } from './menu';

/** One game at school, from its first question to its last. Nothing in it can be lost. */
export interface Lesson {
  readonly el: HTMLElement;
  readonly grid: MenuGrid;
  /** Everything has been answered; only the last cheer is still going on. */
  readonly solved: boolean;
  readonly done: boolean;
  readonly mistakes: number;
  choose(id: string): void;
  tick(seconds: number): void;
}
export type Play = (sound: SoundName) => void;

const PAUSE = 0.9;
/** After this many wrong answers the right one starts to glow. */
const HELP_AFTER = 2;
const dots = (count: number, done: number) => el('div', 'dots', ...Array.from({ length: count }, (_, i) => el('span', i < done ? 'dot on' : 'dot')));

/** Pictures above, answers below. */
class QuestionLesson<Option> implements Lesson {
  readonly grid = new MenuGrid([], 5);
  readonly el: HTMLElement;
  done = false;
  mistakes = 0;
  private readonly show = el('div', 'show');
  private readonly progress = el('div');
  private index = 0;
  private wrong = 0;
  private wait = 0;

  constructor(
    private readonly questions: Question<Option>[],
    private readonly play: Play,
    private readonly back: MenuItem,
    className: string,
    private readonly gap: boolean,
    private readonly option: (option: Option) => Pick<MenuItem, 'icon' | 'label' | 'extra'>,
  ) {
    this.el = el('div', `lesson ${className}`, this.progress, this.show, this.grid.el);
    this.ask();
  }

  get solved(): boolean {
    return this.done || (this.wait > 0 && this.index === this.questions.length - 1);
  }

  private ask(): void {
    const { show, options } = this.questions[this.index]!;
    this.wrong = 0;
    this.progress.replaceChildren(dots(this.questions.length, this.index));
    this.show.replaceChildren(...show.map((thing) => picture(icon(thing))), ...(this.gap ? [el('span', 'gap', '?')] : []));
    this.grid.columns = options.length + 1;
    this.grid.setItems([...options.map((option, i) => ({ id: `o${i}`, enabled: true, ...this.option(option) })), this.back]);
    this.grid.select(0);
  }

  choose(id: string): void {
    if (this.wait > 0) return;
    const right = `o${this.questions[this.index]!.answer}`;
    if (id === right) {
      this.play('right');
      this.grid.button(id)!.classList.add('on');
      animate(this.grid.button(id)!, 'pop');
      this.progress.replaceChildren(dots(this.questions.length, this.index + 1));
      this.wait = PAUSE;
      return;
    }
    this.mistakes++;
    this.play('oops');
    animate(this.grid.button(id)!, 'wobble');
    if (++this.wrong >= HELP_AFTER) this.grid.button(right)!.classList.add('glow');
  }

  tick(seconds: number): void {
    if (this.wait <= 0 || (this.wait -= seconds) > 0) return;
    if (++this.index < this.questions.length) this.ask();
    else this.done = true;
  }
}

/** The number, and for beginners as many dots. */
export const countingGame = (questions: Question<number>[], level: number, play: Play, back: MenuItem): Lesson =>
  new QuestionLesson(questions, play, back, 'counting', false, (count) => ({
    icon: el('span', 'digit', String(count)),
    label: String(count),
    extra: level < 2 ? el('span', 'pips', ...Array.from({ length: count }, () => el('span', 'dot on'))) : undefined,
  }));

export const nextGame = (questions: Question<ProductId>[], play: Play, back: MenuItem): Lesson =>
  new QuestionLesson(questions, play, back, 'next', true, (thing) => ({ icon: thing, label: TEXT[thing] }));

const COLUMNS: Record<number, number> = { 4: 3, 6: 4, 8: 3, 12: 5, 16: 6, 20: 7 };

/** Turn two cards; the same ones stay open. */
export class PairsGame implements Lesson {
  readonly grid = new MenuGrid([], 4);
  readonly el = el('div', 'lesson pairs', this.grid.el);
  private readonly found = new Set<number>();
  private open: number[] = [];
  private misses = 0;
  private missesInRow = 0;
  private wait = 0;

  constructor(
    private readonly cards: ProductId[],
    private readonly play: Play,
    private readonly back: MenuItem,
  ) {
    this.grid.columns = COLUMNS[cards.length] ?? 6;
    this.el.classList.toggle('compact', cards.length > 8);
    this.el.classList.toggle('crowded', cards.length > 12);
    this.draw();
  }

  get solved(): boolean {
    return this.found.size === this.cards.length;
  }

  get done(): boolean {
    return this.solved && this.wait <= 0;
  }

  /** Nobody can know where the cards are, so only many misses count. */
  get mistakes(): number {
    return Math.max(0, this.misses - this.cards.length / 2);
  }

  private draw(): void {
    this.grid.setItems([
      ...this.cards.map((thing, i): MenuItem => {
        const up = this.found.has(i) || this.open.includes(i);
        return { id: `c${i}`, icon: up ? thing : 'card', label: up ? TEXT[thing] : '?', enabled: true };
      }),
      this.back,
    ]);
    for (const i of this.found) this.grid.button(`c${i}`)!.classList.add('on');
    const [first] = this.open;
    if (first === undefined || this.open.length > 1 || this.missesInRow < HELP_AFTER) return;
    const partner = this.cards.findIndex((thing, i) => i !== first && thing === this.cards[first]);
    this.grid.button(`c${partner}`)!.classList.add('glow');
  }

  choose(id: string): void {
    const i = Number(id.slice(1));
    if (this.found.has(i) || this.open.includes(i)) return;
    // Impatient children need not wait until the cards turn back.
    if (this.open.length === 2) this.open = [];
    this.open.push(i);
    this.play('card');
    if (this.open.length === 2) {
      const [a, b] = this.open as [number, number];
      if (this.cards[a] === this.cards[b]) {
        this.play('right');
        this.found.add(a).add(b);
        this.open = [];
        this.missesInRow = 0;
        this.wait = this.found.size === this.cards.length ? PAUSE : 0;
      } else {
        this.misses++;
        this.missesInRow++;
        this.wait = 1.4;
      }
    }
    this.draw();
  }

  tick(seconds: number): void {
    if (this.wait <= 0 || (this.wait -= seconds) > 0 || this.open.length < 2) return;
    this.open = [];
    this.draw();
  }
}

const BELLS = [0, 1, 2, 3] as const;
const RING = 0.6;

/** Bells that ring by themselves, and then wait for the child to do the same. */
export class TuneGame implements Lesson {
  readonly grid = new MenuGrid([], 4);
  readonly el: HTMLElement;
  done = false;
  mistakes = 0;
  private readonly progress = el('div');
  private round = 0;
  private wrong = 0;
  /** Where the example is; the child may play once it has reached the end. */
  private example = 0;
  private listening = true;
  private wait = 0.8;
  private answered = 0;
  private between = false;

  constructor(
    private readonly tunes: number[][],
    private readonly play: Play,
    back: MenuItem,
  ) {
    this.el = el('div', 'lesson tune', this.progress, this.grid.el);
    this.grid.setItems([...BELLS.map((bell): MenuItem => ({ id: `b${bell}`, icon: `bell${bell}` as IconName, label: `${TEXT.bell} ${bell + 1}`, enabled: true })), { id: 'listen', icon: 'sound', label: TEXT.listen, enabled: true }, back]);
    this.progress.append(dots(tunes.length, 0));
    this.el.classList.add('listening');
  }

  get solved(): boolean {
    return this.done || (this.between && this.round === this.tunes.length - 1);
  }

  private ring(bell: number): void {
    this.play(`bell${bell}` as SoundName);
    for (const other of BELLS) this.grid.button(`b${other}`)!.classList.remove('lit');
    animate(this.grid.button(`b${bell}`)!, 'lit');
  }

  private listen(wait: number): void {
    Object.assign(this, { listening: true, example: 0, answered: 0, wait });
    this.el.classList.add('listening');
    this.glow();
  }

  /** Shows the next bell to a child who needs help. */
  private glow(): void {
    const next = !this.listening && !this.between && this.wrong >= HELP_AFTER ? this.tunes[this.round]![this.answered] : undefined;
    for (const bell of BELLS) this.grid.button(`b${bell}`)!.classList.toggle('glow', bell === next);
  }

  choose(id: string): void {
    // The example has been heard completely, so a quick child need not wait for the last bell to fade.
    if (this.listening && this.example === this.tunes[this.round]!.length) this.startAnswering();
    if (this.listening || this.between) return;
    if (id === 'listen') return this.listen(0.3);
    const bell = Number(id.slice(1));
    const tune = this.tunes[this.round]!;
    this.ring(bell);
    if (bell !== tune[this.answered]) {
      this.mistakes++;
      animate(this.el, 'wobble');
      // The right bell glows already: just try again from here.
      if (this.wrong >= HELP_AFTER) return;
      this.wrong++;
      return this.listen(1.1);
    }
    if (++this.answered === tune.length) {
      this.between = true;
      this.wait = PAUSE;
      this.progress.replaceChildren(dots(this.tunes.length, this.round + 1));
    }
    this.glow();
  }

  tick(seconds: number): void {
    if ((!this.listening && !this.between) || (this.wait -= seconds) > 0) return;
    if (this.between) {
      this.between = false;
      this.wrong = 0;
      if (++this.round === this.tunes.length) {
        this.done = true;
        this.round--;
      } else this.listen(0.4);
      return;
    }
    const tune = this.tunes[this.round]!;
    if (this.example < tune.length) {
      this.ring(tune[this.example++]!);
      this.wait = RING;
      return;
    }
    this.startAnswering();
  }

  private startAnswering(): void {
    this.listening = false;
    this.el.classList.remove('listening');
    this.glow();
  }
}
