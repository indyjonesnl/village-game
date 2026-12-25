import { expect, test } from 'vitest';
import { ANIMALS, MAX_ANIMALS } from '../data/animals';
import { PLACES } from '../data/layout';
import { readSave } from '../save/format';
import { animalFree } from './animals';
import { canFence } from './fences';
import { nextRandom } from './rng';
import { type Command, step } from './step';
import { findTarget } from './targeting';
import { mine, testAvatar } from './testing';
import { DAY, HOUR, MORNING } from './time';
import type { Animal, AnimalKind, Slot, World } from './types';
import { createWorld } from './world';

const LAWN = { x: -2, z: 20 };

function village(...kinds: AnimalKind[]) {
  const w = createWorld(1);
  w.villagers = [];
  w.arrival = 'done';
  step(w, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  Object.assign(w.players[0]!, { x: 12, z: 20, facing: 0 });
  w.animals = kinds.map((kind, i): Animal => ({
    id: i + 1, kind, name: 'Pip', color: 0, x: LAWN.x + i * 0.5, z: LAWN.z, facing: 0,
    goalX: LAWN.x + i * 0.5, goalZ: LAWN.z, waitTicks: 0, follow: null, petted: false, fed: 0, days: 0,
  }));
  return w;
}
const toMorning = (w: World) => {
  w.clock = MORNING - 1;
  return step(w, []);
};
/** A closed square of fences around the lawn. */
function pen(w: World, size = 3) {
  for (let i = -size; i <= size; i++)
    for (const [gx, gz] of [[i, -size], [i, size], [-size, i], [size, i]] as const) {
      const cell = { gx: LAWN.x + gx, gz: LAWN.z + gz };
      if (!w.fences.some((f) => f.gx === cell.gx && f.gz === cell.gz)) w.fences.push(cell);
    }
}

test('the store opens when the newcomer lives here', () => {
  const w = village();
  Object.assign(w.players[0]!, { x: PLACES.animalStore.x, z: PLACES.animalStore.z + 0.8, facing: Math.PI });
  expect(findTarget(w, 0)).toEqual({ kind: 'animalStore' });
  expect(step(w, [{ type: 'do', slot: 0 }])).toContainEqual({ type: 'openMenu', slot: 0, menu: 'animalStore' });
  w.arrival = 'none';
  expect(findTarget(w, 0)).toBeNull();
  mine(w).coins = 1000;
  expect(step(w, [{ type: 'buyAnimal', slot: 0, kind: 'chicken' }])).toEqual([]);
});

test('a bought animal costs its price, has a name and follows its buyer', () => {
  const w = village();
  mine(w).coins = 350;
  expect(step(w, [{ type: 'buyAnimal', slot: 0, kind: 'bunny' }])).toContainEqual({ type: 'animalBought', slot: 0, animal: 1, kind: 'bunny' });
  expect(mine(w).coins).toBe(150);
  expect(w.animals[0]).toMatchObject({ kind: 'bunny', follow: 0 });
  expect(w.animals[0]!.name.length).toBeGreaterThan(0);
  expect(step(w, [{ type: 'buyAnimal', slot: 0, kind: 'bunny' }]), 'too expensive').toEqual([]);
  for (let i = 0; i < 100; i++) step(w, [{ type: 'move', slot: 0, x: -1, z: 0 }]);
  const [a, p] = [w.animals[0]!, w.players[0]!];
  expect(Math.hypot(a.x - p.x, a.z - p.z)).toBeLessThan(2.5);
});

test('the village holds twelve animals', () => {
  const w = village(...Array<AnimalKind>(MAX_ANIMALS).fill('chicken'));
  mine(w).coins = 1000;
  expect(step(w, [{ type: 'buyAnimal', slot: 0, kind: 'chicken' }])).toEqual([]);
  expect([w.animals.length, mine(w).coins]).toEqual([MAX_ANIMALS, 1000]);
});

test('a follower crosses the fence with its friend and stays inside when told', () => {
  const w = village('chicken');
  pen(w);
  const [a, p] = [w.animals[0]!, w.players[0]!];
  Object.assign(a, { x: 6, z: 20, follow: 0 });
  Object.assign(p, { x: 5, z: 20 });
  for (let i = 0; i < 35; i++) step(w, [{ type: 'move', slot: 0, x: -1, z: 0 }]);
  for (let i = 0; i < 40; i++) step(w, []);
  expect(findTarget(w, 0)).toEqual({ kind: 'animal', id: 1, action: 'stay' });
  expect(step(w, [{ type: 'do', slot: 0 }])).toContainEqual({ type: 'animalStays', slot: 0, animal: 1, kind: 'chicken' });
  Object.assign(p, { x: 14, z: 20 });
  for (let i = 0; i < DAY; i++) step(w, []);
  expect(Math.max(Math.abs(a.x - LAWN.x), Math.abs(a.z - LAWN.z))).toBeLessThan(2.5);
});

test('animals in a closed pen never get out, animals outside do explore', () => {
  const w = village('chicken', 'bunny', 'capybara');
  pen(w);
  const loose = structuredClone(w.animals[1]!);
  Object.assign(loose, { id: 9, x: 6, z: 20, goalX: 6, goalZ: 20 });
  w.animals.push(loose);
  let far = 0;
  for (let i = 0; i < 3 * DAY; i++) {
    step(w, []);
    for (const a of w.animals.slice(0, 3))
      if (Math.max(Math.abs(a.x - LAWN.x), Math.abs(a.z - LAWN.z)) > 2.5) throw new Error(`${a.kind} got out at ${i}`);
    for (const a of w.animals) if (!animalFree(w, a.x, a.z)) throw new Error(`${a.kind} is inside something at ${i}`);
    far = Math.max(far, Math.hypot(loose.x - 6, loose.z - 20));
  }
  expect(far).toBeGreaterThan(5);
});

test('a chicken lays every morning, a bunny every second, a capybara never', () => {
  const w = village('chicken', 'bunny', 'capybara');
  toMorning(w);
  expect(w.goods.map((g) => g.id)).toEqual(['egg']);
  toMorning(w);
  expect(w.goods.map((g) => g.id).sort()).toEqual(['egg', 'egg', 'wool']);
});

test('walking over goods picks them up, and the crate buys them', () => {
  const w = village();
  const p = w.players[0]!;
  w.goods.push({ id: 'egg', golden: false, x: p.x + 0.5, z: p.z }, { id: 'wool', golden: true, x: p.x + 4, z: p.z });
  expect(step(w, [])).toContainEqual({ type: 'collected', slot: 0, good: 'egg', golden: false, x: p.x + 0.5, z: p.z });
  expect(w.goods).toHaveLength(1);
  expect(mine(w).basket.egg.normal).toBe(1);
  expect(step(w, [{ type: 'sell', slot: 0, crop: 'egg' }])).toContainEqual({ type: 'sold', slot: 0, coins: 30 });
});

test('the first do pets, the next opens the card, and a new morning starts again', () => {
  const w = village('bunny');
  Object.assign(w.players[0]!, { x: LAWN.x, z: LAWN.z - 1, facing: 0 });
  expect(findTarget(w, 0)).toEqual({ kind: 'animal', id: 1, action: 'pet' });
  expect(step(w, [{ type: 'do', slot: 0 }])).toContainEqual({ type: 'petted', slot: 0, animal: 1, kind: 'bunny' });
  expect(step(w, [{ type: 'do', slot: 0 }])).toContainEqual({ type: 'openMenu', slot: 0, menu: 'animal', animal: 1 });
  toMorning(w);
  expect(findTarget(w, 0)).toMatchObject({ action: 'pet' });
});

test('feeding takes one ordinary crop, once a day, and favourites count more', () => {
  const w = village('bunny');
  mine(w).basket.carrot = { normal: 1, golden: 1 };
  mine(w).basket.tomato = { normal: 1, golden: 0 };
  expect(step(w, [{ type: 'feed', slot: 0, animal: 1, crop: 'carrot' }])).toContainEqual({ type: 'fed', slot: 0, animal: 1, kind: 'bunny', favourite: true });
  expect(mine(w).basket.carrot).toEqual({ normal: 0, golden: 1 });
  expect(w.animals[0]!.fed).toBe(2);
  expect(step(w, [{ type: 'feed', slot: 0, animal: 1, crop: 'tomato' }]), 'not hungry any more').toEqual([]);
  toMorning(w);
  expect(step(w, [{ type: 'feed', slot: 0, animal: 1, crop: 'carrot' }]), 'golden ones are kept').toEqual([]);
});

test('care and a capybara make gold more likely, neglect still gives plenty', () => {
  const golden = (care: boolean, friend: boolean) => {
    const w = village('chicken', ...(friend ? (['capybara'] as const) : []));
    let count = 0;
    for (let i = 0; i < 400; i++) {
      if (care) Object.assign(w.animals[0]!, { petted: true, fed: 2 });
      w.goods = [];
      w.animals.forEach((a, n) => Object.assign(a, { x: LAWN.x + n, z: LAWN.z }));
      toMorning(w);
      expect(w.goods).toHaveLength(1);
      if (w.goods[0]!.golden) count++;
    }
    return count;
  };
  const [none, friend, care, both] = [golden(false, false), golden(false, true), golden(true, false), golden(true, true)];
  expect(none).toBeGreaterThan(10);
  expect(friend).toBeGreaterThan(none + 40);
  expect(care).toBeGreaterThan(friend);
  expect(both).toBeGreaterThan(care + 40);
});

test('names can change, coming along can be asked, and giving back returns all coins', () => {
  const w = village('capybara');
  step(w, [{ type: 'rename', slot: 0, animal: 1, name: 'Mochi' }]);
  expect(w.animals[0]!.name).toBe('Mochi');
  expect(step(w, [{ type: 'come', slot: 0, animal: 1 }])).toContainEqual({ type: 'animalComes', slot: 0, animal: 1, kind: 'capybara' });
  expect(w.animals[0]!.follow).toBe(0);
  step(w, [{ type: 'returnAnimal', slot: 0, animal: 1 }]);
  expect([w.animals.length, mine(w).coins]).toEqual([0, ANIMALS.capybara.price]);
});

test('an animal whose friend leaves the game stays in the village', () => {
  const w = village('chicken');
  w.animals[0]!.follow = 0;
  step(w, [{ type: 'leave', slot: 0 }]);
  step(w, []);
  expect(w.animals[0]!.follow).toBeNull();
});

test('goods never pile up without end', () => {
  const w = village(...Array<AnimalKind>(MAX_ANIMALS).fill('chicken'));
  for (let i = 0; i < 20; i++) toMorning(w);
  expect(w.goods.length).toBeLessThanOrEqual(60);
});

test('what did not fit on the grass waits inside the animal', () => {
  const w = village(...Array.from({ length: 12 }, () => 'chicken' as const));
  for (let i = 0; i < 10; i++) toMorning(w);
  expect(w.goods).toHaveLength(60);
  w.goods = [];
  toMorning(w);
  expect(w.goods).toHaveLength(60);
  w.goods = [];
  toMorning(w);
  expect(w.goods, '12 chickens laid 144 eggs in 12 mornings').toHaveLength(144 - 60 - 60);
  w.goods = [];
  toMorning(w);
  expect(w.goods, 'and then it is back to one each').toHaveLength(12);
});

test('feeding a capybara helps its neighbours', () => {
  const golden = (fed: 0 | 2) => {
    const w = village('capybara', 'chicken');
    let count = 0;
    for (let i = 0; i < 600; i++) {
      w.goods = [];
      w.animals.forEach((a, n) => Object.assign(a, { x: LAWN.x + n, z: LAWN.z }));
      w.animals[0]!.fed = fed;
      toMorning(w);
      count += Number(w.goods[0]!.golden);
    }
    return count;
  };
  expect(golden(2)).toBeGreaterThan(golden(0) + 60);
});

test('two wild children with animals and fences break nothing', { timeout: 60_000 }, () => {
  for (let seed = 1; seed <= 5; seed++) {
    const w = createWorld(seed);
    const dice = createWorld(seed + 500);
    const roll = (n: number) => Math.floor(nextRandom(dice) * n);
    w.arrival = 'done';
    mine(w).coins = 5000;
    step(w, [{ type: 'join', slot: 0, avatar: testAvatar('a') }, { type: 'join', slot: 1, avatar: testAvatar('b') }]);
    const heading = [0, 0];
    for (let i = 0; i < 15_000; i++) {
      const commands: Command[] = [];
      for (const slot of [0, 1] as Slot[]) {
        if (roll(30) === 0) heading[slot] = nextRandom(dice) * 7;
        const animal = 1 + roll(14);
        const all: Command[] = [
          { type: 'do', slot }, { type: 'layFence', slot }, { type: 'cycle', slot, dir: 1 }, { type: 'buy', slot, item: 'fence' }, { type: 'sellBack', slot, item: 'fence' },
          { type: 'buyAnimal', slot, kind: (['chicken', 'bunny', 'capybara'] as const)[roll(3)]! }, { type: 'come', slot, animal },
          { type: 'feed', slot, animal, crop: 'carrot' }, { type: 'returnAnimal', slot, animal }, { type: 'sell', slot, crop: 'all' }, { type: 'hop', slot },
        ];
        commands.push({ type: 'move', slot, x: Math.sin(heading[slot]!), z: Math.cos(heading[slot]!) });
        if (roll(3) === 0) commands.push(all[Math.min(roll(40), all.length - 1) === all.length - 1 ? roll(2) : roll(all.length)]!);
      }
      step(w, commands);
      const counts = [mine(w).coins, mine(w).fencePieces, ...Object.values(mine(w).basket).flatMap((b) => [b.normal, b.golden])];
      if (counts.some((n) => n < 0 || !Number.isInteger(n))) throw new Error(`bad count at ${i}: ${counts}`);
      if (new Set(w.fences.map((f) => `${f.gx},${f.gz}`)).size !== w.fences.length) throw new Error('two fences in one place');
      if (i % 3000 === 0) expect(() => readSave({ format: 'village-game', version: 2, savedAt: i, picture: '', world: w })).not.toThrow();
    }
    expect(w.animals.length + w.fences.length).toBeGreaterThan(0);
    expect(canFence(w, 0, 0)).toBe(false);
    expect(HOUR).toBeGreaterThan(0);
  }
});
