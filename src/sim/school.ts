import { CRAFT_MORNINGS, HARD, MAX_LEVEL, SCHOOL_PRESENTS, STREAK } from '../data/school';
import type { LessonId, Pack, World } from './types';

export const schoolOpen = (world: World): boolean => world.villagers.some((v) => v.id === 'teacher');

/** How hard this game is for this child. Never shown to anyone. */
export const levelOf = (world: World, pupil: string, game: LessonId): number => world.school.pupils[pupil]?.[game]?.level ?? 0;

/** Every finished game is a star, however it went. Returns the present that comes with it, if any. */
export function finishLesson(world: World, pack: Pack, pupil: string, game: LessonId, mistakes: number): { stars: number; present: (typeof SCHOOL_PRESENTS)[number] | undefined } {
  const { school } = world;
  const record = ((school.pupils[pupil] ??= {})[game] ??= { level: 0, good: 0, hard: 0 });
  record.good = mistakes === 0 ? record.good + 1 : 0;
  record.hard = mistakes >= HARD ? record.hard + 1 : 0;
  if (record.good === STREAK) Object.assign(record, { level: Math.min(MAX_LEVEL, record.level + 1), good: 0 });
  if (record.hard === STREAK) Object.assign(record, { level: Math.max(0, record.level - 1), hard: 0 });
  const stars = ++school.stars;
  const present = SCHOOL_PRESENTS.find((p) => p.stars === stars);
  if (present) pack.decoBox[present.piece]++;
  return { stars, present };
}

/** Whether the class has finished something this morning. */
export function craftDay(world: World): boolean {
  world.school.mornings = (world.school.mornings + 1) % CRAFT_MORNINGS;
  return world.school.mornings === 0;
}
