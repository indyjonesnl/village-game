import { expect, test } from 'vitest';
import { FIND_IDS } from '../data/finds';
import { DONATION_BOX, INTERIORS, LESSON_SPOTS, MUSEUM_DESK, MUSEUM_ROOMS, PUPIL_SEAT, SCHOOL_DESK, STANDS } from '../data/interiors';
import { PLACES, type Point } from '../data/layout';
import { LESSONS } from '../data/school';
import { readSave } from '../save/format';
import { free, move } from './house';
import { regionOf } from './regions';
import { step } from './step';
import { findTarget } from './targeting';
import { mine, testAvatar } from './testing';
import { HOUR, MORNING } from './time';
import type { FriendId, World } from './types';
import { createWorld } from './world';

const file = (world: unknown) => ({ format: 'village-game', version: 2, savedAt: 1, picture: '', world: JSON.parse(JSON.stringify(world)) });

/** A village with a museum and a school; everybody stands far from their doors. */
function village(children = 1): World {
  const w = createWorld(5);
  w.ideas.push('museum', 'school');
  const first = w.villagers[0]!;
  w.villagers = (['curator', 'teacher', 'child', 'gardener'] as FriendId[]).map((id, i) => ({ ...first, id, x: 0, z: 4 + i, spot: 2, waitTicks: 0 }));
  (['a', 'b'] as const).slice(0, children).forEach((id, i) => step(w, [{ type: 'join', slot: i as 0 | 1, avatar: testAvatar(id) }]));
  w.clock = 17 * HOUR;
  return w;
}
const press = (w: World, slot: 0 | 1 = 0) => step(w, [{ type: 'do', slot }]);
const put = (w: World, at: Point, slot: 0 | 1 = 0, facing = Math.PI) => Object.assign(w.players[slot]!, { x: at.x, z: at.z, facing });
const enter = (w: World, place: 'museum' | 'school', slot: 0 | 1 = 0) => {
  put(w, { x: PLACES[place].x, z: PLACES[place].z + 0.9 }, slot);
  return press(w, slot);
};
const friend = (w: World, id: FriendId) => w.villagers.find((v) => v.id === id)!;

test('do at the door goes in, and the mat leads back out; the other child stays outside', () => {
  for (const place of ['museum', 'school'] as const) {
    const w = village(2);
    expect(enter(w, place)).toContainEqual({ type: 'wentIn', slot: 0 });
    const [p, q] = w.players;
    expect([regionOf(p!.x), regionOf(q!.x)]).toEqual([place, 'village']);
    expect(free(w, p!.x, p!.z, 0.4)).toBe(true);
    // Eager pressing does not lead straight out again.
    expect(press(w).some((e) => e.type === 'wentOut')).toBe(false);
    p!.facing = 0;
    expect(findTarget(w, 0)).toEqual({ kind: 'exit', place });
    expect(press(w)).toContainEqual({ type: 'wentOut', slot: 0 });
    expect([regionOf(p!.x), free(w, p!.x, p!.z, 0.4)]).toEqual(['village', true]);
    expect(Math.hypot(p!.x - PLACES[place].x, p!.z - PLACES[place].z)).toBeLessThan(1.6);
  }
});

test('without a curator or teacher the doors stay shut', () => {
  const w = village();
  w.villagers = [];
  for (const place of ['museum', 'school'] as const) {
    put(w, { x: PLACES[place].x, z: PLACES[place].z + 0.9 });
    expect(findTarget(w, 0)).toBeNull();
  }
});

/** Every place that can be walked to, in small steps. */
function reachable(w: World, from: Point): Point[] {
  const seen = new Map<string, Point>();
  const queue = [from];
  for (let at = queue.pop(); at; at = queue.pop())
    for (const [dx, dz] of [[0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]] as const) {
      const to = { x: at.x + dx, z: at.z + dz };
      const key = Math.round(to.x * 4) + ',' + Math.round(to.z * 4);
      if (seen.has(key) || !free(w, to.x, to.z, 0.4)) continue;
      seen.set(key, to);
      queue.push(to);
    }
  return [...seen.values()];
}

test('every find has a stand of its own, and children can walk up to everything', () => {
  const w = village();
  w.found = [...FIND_IDS];
  w.donations = 3;
  expect(new Set(STANDS.map((s) => s.id))).toEqual(new Set(FIND_IDS));
  expect(STANDS).toHaveLength(FIND_IDS.length);
  const museum = reachable(w, INTERIORS.museum.entrance);
  const school = reachable(w, INTERIORS.school.entrance);
  const finds = (spots: Point[], goal: Point, wanted: object) =>
    spots.some((at) => {
      if (Math.hypot(at.x - goal.x, at.z - goal.z) > 1.8) return false;
      put(w, at, 0, Math.atan2(goal.x - at.x, goal.z - at.z));
      return JSON.stringify(findTarget(w, 0)) === JSON.stringify(wanted);
    });
  for (const stand of STANDS) expect(finds(museum, stand, { kind: 'stand', id: stand.id }), stand.id).toBe(true);
  expect(finds(museum, MUSEUM_DESK, { kind: 'museum' })).toBe(true);
  expect(finds(museum, DONATION_BOX, { kind: 'donationBox' })).toBe(true);
  expect(finds(school, SCHOOL_DESK, { kind: 'school' })).toBe(true);
  for (const game of LESSONS) expect(finds(school, LESSON_SPOTS[game], { kind: 'lesson', game }), game).toBe(true);
});

test('the walls hold: whoever pushes in any direction stays inside', () => {
  const w = village();
  for (const place of ['museum', 'school'] as const) {
    let at = INTERIORS[place].entrance;
    for (let i = 0; i < 6000; i++) {
      const angle = Math.floor(i / 40) * 2.4;
      at = move(w, at.x, at.z, Math.sin(angle) * 0.2, Math.cos(angle) * 0.2, 0.4);
      if (!free(w, at.x, at.z, 0.39) || regionOf(at.x) !== place) throw new Error('out of the ' + place + ' at ' + at.x + ', ' + at.z);
    }
  }
});

test('a find goes on its stand with one press; after that there is something to look at', () => {
  const w = village();
  const stand = STANDS.find((s) => s.id === 'crab')!;
  put(w, { x: stand.x, z: stand.z + (stand.front ? -1.2 : 1.2) }, 0, stand.front ? 0 : Math.PI);
  expect(findTarget(w, 0), 'nothing to give or to see').toBeNull();
  w.found = ['crab'];
  expect(press(w)).toContainEqual({ type: 'donated', slot: 0, id: 'crab', count: 1 });
  expect(w.given).toEqual(['crab']);
  expect(press(w)).toEqual([{ type: 'admired', slot: 0, id: 'crab' }]);
  expect(w.given).toEqual(['crab']);
});

test('nothing is given through a wall', () => {
  const w = village();
  w.found = [...FIND_IDS];
  for (const room of MUSEUM_ROOMS)
    for (const z of [-1.2, 1.4])
      for (const [x, side] of [[room.x0 + 0.45, -1], [room.x1 - 0.45, 1]] as const) {
        put(w, { x, z }, 0, (side * Math.PI) / 2);
        const target = findTarget(w, 0);
        if (target?.kind !== 'stand') continue;
        const at = STANDS.find((s) => s.id === target.id)!;
        expect(at.x > room.x0 && at.x < room.x1, target.id).toBe(true);
      }
});

test('every morning the donation box holds a coin for every two finds, and waits for the children', () => {
  const w = village();
  w.given = FIND_IDS.slice(0, 9);
  w.found = [...w.given];
  for (let day = 0; day < 2; day++) {
    w.clock = MORNING - 1;
    step(w, []);
  }
  expect(w.donations).toBe(8);
  expect(readSave(file(w)).world.donations).toBe(8);
  const { coins } = mine(w);
  put(w, { x: DONATION_BOX.x, z: DONATION_BOX.z + 1.2 });
  expect(press(w)).toContainEqual({ type: 'donations', slot: 0, coins: 8 });
  expect([mine(w).coins, w.donations]).toEqual([coins + 8, 0]);
  expect(findTarget(w, 0)?.kind).not.toBe('donationBox');
});

test('whoever runs the place is there to welcome a child, and comes out afterwards', () => {
  for (const [place, id] of [['museum', 'curator'], ['school', 'teacher']] as const) {
    const w = village();
    enter(w, place);
    const host = friend(w, id);
    expect([regionOf(host.x), host.x, host.z]).toEqual([place, INTERIORS[place].post.x, INTERIORS[place].post.z]);
    for (let i = 0; i < 200; i++) step(w, []);
    expect(regionOf(host.x)).toBe(place);
    put(w, INTERIORS[place].entrance, 0, 0);
    press(w);
    for (let i = 0; i < 5; i++) step(w, []);
    expect(regionOf(host.x)).toBe('village');
    expect(Math.hypot(host.x - PLACES[place].x, host.z - PLACES[place].z)).toBeLessThan(2.5);
    for (let i = 0; i < 2000; i++) step(w, []);
    expect(regionOf(host.x)).toBe('village');
  }
});

test('nobody vanishes before the eyes of the other child, but walks in as soon as nobody looks', () => {
  const w = village(2);
  const host = friend(w, 'curator');
  put(w, { x: host.x + 2.5, z: host.z }, 1);
  enter(w, 'museum');
  for (let i = 0; i < 40; i++) step(w, []);
  expect(regionOf(host.x)).toBe('village');
  put(w, { x: -20, z: -20 }, 1);
  Object.assign(host, { x: 10, z: 14 });
  put(w, { x: 180, z: 0.4 });
  step(w, []);
  expect(regionOf(host.x)).toBe('museum');
  for (let i = 0; i < 400; i++) step(w, []);
  expect([host.x, host.z]).toEqual([INTERIORS.museum.post.x, INTERIORS.museum.post.z]);
});

test('villagers come to look at the museum, never through a stand, and go home again', () => {
  const w = village();
  enter(w, 'museum');
  let seen = 0;
  const rooms = new Set<number>();
  w.given = [...FIND_IDS];
  put(w, { x: 152, z: 0.4 });
  for (let i = 0; i < 12000 && w.clock !== 5 * HOUR; i++) {
    step(w, []);
    for (const v of w.villagers) if (regionOf(v.x) === 'museum' && !free(w, v.x, v.z, 0.25)) throw new Error(v.id + ' in a stand at ' + v.x + ', ' + v.z);
    const guest = w.villagers.find((v) => v.visit?.place === 'museum' && v.visit.as === 'guest');
    if (!guest) continue;
    seen++;
    rooms.add(MUSEUM_ROOMS.findIndex((r) => guest.x >= r.x0 && guest.x < r.x1));
  }
  expect(seen).toBeGreaterThan(200);
  expect(rooms.size).toBeGreaterThan(1);
  put(w, INTERIORS.museum.entrance, 0, 0);
  press(w);
  for (let i = 0; i < 5; i++) step(w, []);
  expect(w.villagers.every((v) => regionOf(v.x) === 'village')).toBe(true);
});

test('by day the village child sits at a desk in school, and strolls afterwards', () => {
  const w = village();
  const child = friend(w, 'child');
  put(w, { x: 20, z: 20 });
  w.clock = 8 * HOUR;
  while (w.clock < 11 * HOUR) step(w, []);
  expect([child.x, child.z]).toEqual([PUPIL_SEAT.x, PUPIL_SEAT.z]);
  while (w.clock < 22 * HOUR) step(w, []);
  expect(regionOf(child.x)).toBe('village');
});

test('on the day of a festival everybody is outside', () => {
  const w = village();
  enter(w, 'museum');
  w.calendar = 3;
  w.clock = MORNING - 1;
  for (let i = 0; i < 1200; i++) step(w, []);
  expect(w.party.started).toBe(true);
  for (const v of w.villagers) expect(regionOf(v.x), v.id).toBe('village');
});

test('each game has its own place in the classroom, and the desk shows them all', () => {
  const w = village();
  for (const game of LESSONS) {
    const at = LESSON_SPOTS[game];
    put(w, { x: at.x, z: at.z + 1.2 });
    expect(press(w)).toContainEqual({ type: 'openMenu', slot: 0, menu: 'lesson', game });
  }
  put(w, { x: SCHOOL_DESK.x, z: SCHOOL_DESK.z + 1.2 });
  expect(press(w)).toContainEqual({ type: 'openMenu', slot: 0, menu: 'school' });
});

test('an animal comes along, and may stay in the museum', () => {
  const w = village();
  mine(w).coins = 1000;
  w.villagers.push({ ...w.villagers[0]!, id: 'newcomer' });
  w.arrival = 'done';
  step(w, [{ type: 'buyAnimal', slot: 0, kind: 'chicken' }]);
  enter(w, 'museum');
  for (let i = 0; i < 60; i++) step(w, []);
  const [hen] = w.animals;
  expect(regionOf(hen!.x)).toBe('museum');
  hen!.follow = null;
  for (let i = 0; i < 1500; i++) {
    step(w, []);
    if (!free(w, hen!.x, hen!.z, 0.25)) throw new Error('the hen is stuck');
  }
  expect(regionOf(readSave(file(w)).world.animals[0]!.x)).toBe('museum');
});

test('an animal that followed a child into a building is back in the village when the game opens again', () => {
  const w = village();
  w.animals = [{ id: 1, kind: 'chicken', name: 'Pip', color: 0, x: INTERIORS.museum.entrance.x, z: INTERIORS.museum.entrance.z, facing: 0, goalX: 0, goalZ: 0, waitTicks: 0, follow: 0, petted: true, fed: 0, days: 0 }];
  const [hen] = readSave(file(w)).world.animals;
  expect([regionOf(hen!.x), hen!.follow, free(w, hen!.x, hen!.z, 0.25)]).toEqual(['village', null, true]);
});

test('a village saved while somebody is inside opens with everybody outside, and older villages open too', () => {
  const w = village();
  enter(w, 'school');
  const kept = readSave(file(w)).world;
  for (const v of kept.villagers) expect([regionOf(v.x), v.visit]).toEqual(['village', null]);
  const old = file(w);
  delete old.world.donations;
  for (const v of old.world.villagers) delete v.visit;
  expect(readSave(old).world.donations).toBe(0);
  const bad = file(w);
  bad.world.donations = -4;
  expect(readSave(bad).world.donations).toBe(0);
});
