import type { DecoKind, LessonId } from '../sim/types';

export const LESSONS: LessonId[] = ['counting', 'pairs', 'next', 'tune'];
export const MAX_LEVEL = 5;
/** Games in a row without a mistake to go up, and hard ones in a row to go down. */
export const STREAK = 2;
export const HARD = 3;

/** By level: the highest number to count, and how many answers to choose from. */
export const COUNT_TO = [3, 5, 8, 10, 14, 20];
export const COUNT_CHOICES = [3, 3, 3, 4, 4, 4];
export const PAIRS = [2, 3, 4, 6, 8, 10];
export const TUNE_LENGTH = [2, 3, 4, 5, 6, 7];
/** What repeats at each level; every letter is another picture. */
export const PATTERNS = [['AB'], ['AB', 'AAB', 'ABB'], ['ABC', 'AABB'], ['ABC', 'ABAC', 'AABB'], ['ABCB', 'AABC', 'ABAC'], ['ABCD', 'ABBC', 'ABCC']];
export const NEXT_CHOICES = [2, 3, 3, 4, 4, 4];
export const QUESTIONS = 4;

/** Presents for all stars of the village together. */
export const SCHOOL_PRESENTS: { stars: number; piece: DecoKind }[] = [
  { stars: 5, piece: 'chalkboard' },
  { stars: 15, piece: 'globe' },
  { stars: 30, piece: 'schoolBell' },
  { stars: 50, piece: 'schoolBag' },
];
export const CRAFT_MORNINGS = 3;
/** Hours in which the village child is at school. */
export const SCHOOL_HOURS = [8, 15] as const;
