import { expect, test } from 'vitest';
import { LESSONS, MAX_LEVEL } from '../data/school';
import { regionOf } from './regions';
import { PLACES, SPOTS } from '../data/layout';
import { readSave } from '../save/format';
import { countingLesson, nextLesson, pairsLesson, tuneLesson } from './lessons';
import { step } from './step';
import { findTarget } from './targeting';
import { allPacks } from './packs';
import { mine, payFor, testAvatar } from './testing';
import { HOUR, MORNING } from './time';
import type { LessonId, World } from './types';
import { createWorld } from './world';

const file = (world: World) => ({ format: 'village-game', version: 2, savedAt: 1, picture: '', world });
const toMorning = (w: World) => {
  w.clock = MORNING - 1;
  return step(w, []);
};
function village() {
  const w = createWorld(1);
  step(w, [{ type: 'join', slot: 0, avatar: testAvatar('a') }, { type: 'join', slot: 1, avatar: testAvatar('b') }]);
  w.ideas.push('bigCan', 'sprinkler', 'bakery');
  toMorning(w);
  mine(w).coins = 1000;
  return w;
}
const open = () => {
  const w = village();
  w.ideas.push('school');
  toMorning(w);
  return w;
};
const learn = (w: World, mistakes: number, game: LessonId = 'counting', slot: 0 | 1 = 0) => step(w, [{ type: 'lesson', slot, game, mistakes }]);

test('ten hearts and 400 coins: the teacher moves in and the school opens', () => {
  const w = village();
  Object.assign(w.players[0]!, { x: PLACES.school.x, z: PLACES.school.z + 1, facing: Math.PI });
  expect(findTarget(w, 0)).toBeNull();
  expect(learn(w, 0)).toEqual([]);
  w.deeds.hearts = 10;
  payFor(w, 'school');
  expect(mine(w).coins).toBe(600);
  expect(toMorning(w)).toContainEqual({ type: 'villagerArrived', id: 'teacher' });
  expect(step(w, [{ type: 'do', slot: 0 }])).toContainEqual({ type: 'wentIn', slot: 0 });
});

test('every game gives a star, however it went, and stars bring presents', () => {
  const w = open();
  const presents: [number, string][] = [];
  for (let n = 1; n <= 60; n++) {
    const events = learn(w, n % 7, 'pairs', (n % 2) as 0 | 1);
    expect(events[0]).toEqual({ type: 'lessonDone', slot: n % 2, game: 'pairs', stars: n });
    for (const e of events) if (e.type === 'giftPiece') presents.push([n, e.kind]);
  }
  expect(presents).toEqual([[5, 'chalkboard'], [15, 'globe'], [30, 'schoolBell'], [50, 'schoolBag']]);
  expect(presents.every(([, kind]) => allPacks(w).some((pack) => pack.decoBox[kind as 'globe'] === 1))).toBe(true);
});

test('each child has a level of their own for each game, which rises and falls quietly', () => {
  const w = open();
  const level = (id: string, game: LessonId = 'counting') => w.school.pupils[id]?.[game]?.level ?? 0;
  learn(w, 0);
  expect(level('a')).toBe(0);
  learn(w, 0);
  expect([level('a'), level('b'), level('a', 'tune')]).toEqual([1, 0, 0]);
  learn(w, 0);
  learn(w, 1);
  learn(w, 0);
  expect(level('a'), 'two in a row').toBe(1);
  learn(w, 5);
  expect(level('a')).toBe(1);
  learn(w, 5);
  expect(level('a')).toBe(0);
  for (let i = 0; i < 6; i++) learn(w, 9);
  expect(level('a')).toBe(0);
  for (let i = 0; i < 40; i++) learn(w, 0);
  expect(level('a')).toBe(MAX_LEVEL);
});

const seeds = Array.from({ length: 60 }, (_, i) => i * 977 + 1);
const levels = Array.from({ length: MAX_LEVEL + 1 }, (_, i) => i);

test('counting: the right number is among different answers, and grows with the level', () => {
  const most = levels.map((level) => {
    let highest = 0;
    for (const rng of seeds)
      for (const { show, options, answer } of countingLesson({ rng }, level)) {
        expect(show.length).toBeGreaterThan(0);
        expect(new Set(show).size).toBe(1);
        expect(new Set(options).size).toBe(options.length);
        expect(options[answer]).toBe(show.length);
        expect(Math.min(...options)).toBeGreaterThan(0);
        highest = Math.max(highest, show.length);
      }
    return highest;
  });
  expect(most).toEqual([3, 5, 8, 10, 14, 20]);
});

test('what comes next: the answer really continues the pattern', () => {
  for (const level of levels)
    for (const rng of seeds)
      for (const { show, options, answer } of nextLesson({ rng }, level)) {
        expect(new Set(options).size).toBe(options.length);
        expect(options.length).toBeGreaterThanOrEqual(2);
        const all = [...show, options[answer]!];
        const fits = [2, 3, 4].filter((n) => all.length >= n * 2 && all.every((thing, i) => i < n || thing === all[i - n]));
        expect(fits.length, all.join()).toBeGreaterThan(0);
        // No other answer may be just as good for the shortest pattern.
        expect(new Set(all).size).toBeGreaterThan(1);
      }
});

test('pairs: every card has exactly one partner, with more cards at higher levels', () => {
  const sizes = levels.map((level) => {
    const cards = pairsLesson({ rng: 7 }, level);
    for (const card of cards) expect(cards.filter((other) => other === card)).toHaveLength(2);
    return cards.length / 2;
  });
  expect(sizes).toEqual([2, 3, 4, 6, 8, 10]);
});

test('tunes: longer at higher levels, on four bells', () => {
  expect(levels.map((level) => tuneLesson({ rng: 3 }, level).length)).toEqual([2, 3, 4, 5, 6, 7]);
  for (const rng of seeds) for (const bell of tuneLesson({ rng }, 5)) expect([0, 1, 2, 3]).toContain(bell);
});

test('the child is at school by day and strolls afterwards', () => {
  const w = open();
  w.players = [];
  w.clock = 8 * HOUR;
  while (w.clock < 11 * HOUR) step(w, []);
  const child = w.villagers.find((v) => v.id === 'child')!;
  const near = () => Math.hypot(child.x - PLACES.school.x, child.z - PLACES.school.z);
  for (let i = 0; i < HOUR; i++) {
    step(w, []);
    expect(regionOf(child.x)).toBe('school');
  }
  let away = 0;
  while (w.clock < 22 * HOUR) {
    step(w, []);
    if (regionOf(child.x) === 'village') away = Math.max(away, near());
  }
  expect(away).toBeGreaterThan(8);
  expect(SPOTS[child.spot]).toBeDefined();
});

test('with a befriended teacher the class makes something every third morning', () => {
  const w = open();
  w.friends.teacher.points = 16;
  const helped = Array.from({ length: 9 }, () => toMorning(w)).map((events) => events.some((e) => e.type === 'friendsHelped'));
  expect(helped.filter(Boolean)).toHaveLength(3);
  expect(Object.values(mine(w).decoBox).reduce((a, b) => a + b, 0)).toBe(3);
});

test('school results are saved, and nonsense is refused', () => {
  const w = open();
  for (const game of LESSONS) learn(w, 0, game);
  expect(readSave(file(w)).world.school).toEqual(w.school);
  for (const spoil of [(s: any) => (s.stars = -1), (s: any) => (s.pupils.a.counting.level = 99), (s: any) => (s.pupils.a.chess = { level: 0, good: 0, hard: 0 })]) {
    const bad = JSON.parse(JSON.stringify(w));
    spoil(bad.school);
    expect(() => readSave(file(bad))).toThrow();
  }
});
