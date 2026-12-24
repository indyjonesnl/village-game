import { COUNT_CHOICES, COUNT_TO, NEXT_CHOICES, PAIRS, PATTERNS, QUESTIONS, TUNE_LENGTH } from '../data/school';
import { nextRandom } from './rng';
import type { ProductId, World } from './types';

type Dice = Pick<World, 'rng'>;
/** Pictures that are easy to tell apart. */
const THINGS: ProductId[] = ['carrot', 'strawberry', 'pumpkin', 'sunflower', 'egg', 'watermelon', 'starfish', 'clownfish', 'cookies', 'pizza', 'crab', 'wool'];

export interface Question<Option> {
  show: ProductId[];
  options: Option[];
  /** Which option is right. */
  answer: number;
}

const below = (dice: Dice, n: number) => Math.floor(nextRandom(dice) * n);

function shuffled<T>(dice: Dice, list: readonly T[]): T[] {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = below(dice, i + 1);
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

const questions = <T>(make: () => T): T[] => Array.from({ length: QUESTIONS }, make);

/** How many are there? */
export function countingLesson(dice: Dice, level: number): Question<number>[] {
  const most = COUNT_TO[level]!;
  const least = level < 2 ? 1 : Math.floor(most / 2) - 1;
  return questions(() => {
    const count = least + below(dice, most - least + 1);
    const near = Array.from({ length: 7 }, (_, i) => count - 3 + i).filter((n) => n > 0 && n !== count);
    const options = [count, ...shuffled(dice, near).slice(0, COUNT_CHOICES[level]! - 1)].sort((a, b) => a - b);
    const thing = THINGS[below(dice, THINGS.length)]!;
    return { show: Array.from({ length: count }, () => thing), options, answer: options.indexOf(count) };
  });
}

/** Which one continues the row? */
export function nextLesson(dice: Dice, level: number): Question<ProductId>[] {
  return questions(() => {
    const pattern = PATTERNS[level]![below(dice, PATTERNS[level]!.length)]!;
    const things = shuffled(dice, THINGS);
    const thing = (i: number) => things[pattern.charCodeAt(i % pattern.length) - 65]!;
    // Always at least twice the whole pattern, so it can be seen.
    const length = pattern.length * 2 + below(dice, pattern.length);
    const right = thing(length);
    const used = [...new Set(pattern)].map((_, i) => things[i]!);
    const wrong = [...used.filter((t) => t !== right), ...things.slice(used.length)].slice(0, NEXT_CHOICES[level]! - 1);
    const options = shuffled(dice, [right, ...wrong]);
    return { show: Array.from({ length }, (_, i) => thing(i)), options, answer: options.indexOf(right) };
  });
}

/** Cards that lie face down. */
export function pairsLesson(dice: Dice, level: number): ProductId[] {
  const kinds = shuffled(dice, THINGS).slice(0, PAIRS[level]!);
  return shuffled(dice, [...kinds, ...kinds]);
}

/** Bells from 0 to 3, to be played back. The same bell never rings three times in a row. */
export function tuneLesson(dice: Dice, level: number): number[] {
  const tune: number[] = [];
  while (tune.length < TUNE_LENGTH[level]!) {
    const bell = below(dice, 4);
    if (tune.at(-1) !== bell || tune.at(-2) !== bell) tune.push(bell);
  }
  return tune;
}
