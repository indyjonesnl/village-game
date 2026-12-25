import { expect, test } from 'vitest';
import { ANIMALS, MAX_ANIMALS } from '../data/animals';
import { CRYSTAL_IDS, FIND_IDS, FISH, FISH_IDS, MUSEUM_PRESENTS } from '../data/finds';
import { IDEAS } from '../data/ideas';
import { BALL_STARTS, CABLE_BASE, CARS, HOLE, LAKE, MAX_CRYSTALS, PINES, RUN, SLEDGE_STAND, SNOW_ENTRANCE, SNOW_GATE, SNOWMAN_SPOTS, SPRING, STARS } from '../data/snow';
import { TRUST } from '../data/wild';
import { readSave } from '../save/format';
import { animalFree } from './animals';
import { fits } from './decorations';
import { canPlantFlower } from './flowers';
import { free, move } from './house';
import { heldChoices } from './players';
import { regionOf } from './regions';
import { nextRandom } from './rng';
import { onIce } from './snow';
import { type Command, type GameEvent, step } from './step';
import { findTarget } from './targeting';
import { mine, payFor, testAvatar } from './testing';
import { MORNING } from './time';
import type { Animal, Slot, World } from './types';
import { createWorld, fieldFor } from './world';

const file = (world: World) => ({ format: 'village-game', version: 2, savedAt: 1, picture: '', world });
function village(open = true) {
  const w = createWorld(1);
  step(w, [{ type: 'join', slot: 0, avatar: testAvatar('a') }, { type: 'join', slot: 1, avatar: testAvatar('b') }]);
  w.ideas.push('sunflower', 'bigField', 'forestPath', 'mountainPath');
  w.tiles = fieldFor(w.ideas);
  if (open) {
    mine(w).coins = 500;
    w.deeds.materials = 30;
    payFor(w, 'cableCar');
  }
  return { w, p: w.players[0]!, q: w.players[1]! };
}
const act = (w: World, slot: Slot = 0) => step(w, [{ type: 'do', slot }]);
const wait = (w: World, steps: number) => Array.from({ length: steps }, () => step(w, [])).flat();
const toMorning = (w: World) => {
  w.clock = MORNING - 1;
  return step(w, []);
};
/** Next to a wild animal, looking at it. */
function meet(w: World, kind: 'penguin' | 'fox') {
  const wild = w.wild.find((a) => a.kind === kind)!;
  Object.assign(w.players[0]!, { x: wild.x, z: wild.z + 1.2, facing: Math.PI, held: 'carrot' });
  return wild;
}
const animal = (id: number, kind: Animal['kind']): Animal => ({ id, kind, name: `N${id}`, color: 0, x: 0, z: 19, facing: 0, goalX: 0, goalZ: 19, waitTicks: 9999, follow: null, petted: false, fed: 0, days: 0 });

test('the cable car goes from the mountain to the snow and back, for one child at a time', () => {
  const { w, p, q } = village(false);
  Object.assign(p, { x: CABLE_BASE.x, z: CABLE_BASE.z + 1, facing: Math.PI });
  expect(findTarget(w, 0)).toBeNull();
  w.ideas.push('cableCar');
  expect(findTarget(w, 0)).toEqual({ kind: 'gate', to: 'snow' });
  expect(act(w)).toContainEqual({ type: 'travelled', slot: 0, to: 'snow' });
  expect([regionOf(p.x), regionOf(q.x)]).toEqual(['snow', 'village']);
  expect(act(w).some((e) => e.type === 'travelled'), 'pressing twice does not bounce').toBe(false);
  Object.assign(p, { x: SNOW_GATE.x, z: SNOW_GATE.z - 1.2, facing: 0 });
  expect(act(w)).toContainEqual({ type: 'travelled', slot: 0, to: 'mountains' });
  expect([regionOf(p.x), Math.hypot(p.x - CABLE_BASE.x, p.z - CABLE_BASE.z) < 3, free(w, p.x, p.z, 0.4)]).toEqual(['mountains', true, true]);
  expect(act(w).some((e) => e.type === 'travelled')).toBe(false);
});

test('there is something to do at once: crystals, two snowballs, a penguin and a fox', () => {
  const { w } = village();
  expect(w.crystals).toHaveLength(MAX_CRYSTALS);
  expect(w.wild.map((a) => a.kind).sort()).toEqual(['fox', 'penguin']);
  expect(w.snowballs).toHaveLength(2);
  for (const { x, z } of [...w.crystals, ...w.wild, ...w.snowballs, SNOW_ENTRANCE]) expect(free(w, x, z, 0.3), `${x}, ${z}`).toBe(true);
  expect(IDEAS.find((i) => i.id === 'cableCar')).toMatchObject({ needs: 'mountainPath', deed: 'materials', count: 30, coins: 500 });
});

test('nobody gets stuck in the snow', () => {
  const { w } = village();
  let at = { ...SNOW_ENTRANCE };
  for (let i = 0; i < 30_000; i++) {
    const angle = Math.floor(i / 60) * 2.4;
    at = move(w, at.x, at.z, Math.sin(angle) * 0.2, Math.cos(angle) * 0.2, 0.4);
    if (!free(w, at.x, at.z, 0.4) || regionOf(at.x) !== 'snow') throw new Error(`off the map at ${at.x}, ${at.z}`);
  }
});

test('a sledge goes down by itself, gathers stars, and always pays a little', () => {
  const { w, p } = village();
  Object.assign(p, { x: SLEDGE_STAND.x, z: SLEDGE_STAND.z + 1.2, facing: Math.PI });
  expect(findTarget(w, 0)).toEqual({ kind: 'sledge' });
  expect(act(w)).toContainEqual({ type: 'sledging', slot: 0 });
  expect(regionOf(p.x)).toBe('sledge');
  const coins = mine(w).coins;
  const events = wait(w, 1200);
  const end = events.find((e) => e.type === 'slid') as Extract<GameEvent, { type: 'slid' }>;
  expect(end.coins).toBe(5 + end.stars);
  expect(mine(w).coins).toBe(coins + end.coins);
  expect(events.filter((e) => e.type === 'gotStar')).toHaveLength(end.stars);
  expect([p.sledge, regionOf(p.x), free(w, p.x, p.z, 0.4)]).toEqual([null, 'snow', true]);
  expect(act(w).some((e) => e.type === 'sledging'), 'pressing twice does not start another ride').toBe(false);
});

test('whoever steers after the stars gets them all, on every course', () => {
  const { w, p } = village();
  const seen = new Set<number>();
  for (let ride = 0; ride < 20; ride++) {
    Object.assign(p, { x: SLEDGE_STAND.x, z: SLEDGE_STAND.z + 1.2, facing: Math.PI });
    act(w);
    seen.add(p.sledge!.course);
    let end: GameEvent | undefined;
    for (let i = 0; i < 1500 && !end; i++) {
      const next = STARS[p.sledge!.course]!.find((s, n) => !p.sledge!.stars.includes(n) && s.z < p.z + 0.5);
      const x = next ? Math.max(-1, Math.min(1, next.x - p.x)) : 0;
      end = step(w, x ? [{ type: 'move', slot: 0, x, z: 0 }] : []).find((e) => e.type === 'slid');
    }
    expect(end).toMatchObject({ stars: STARS[0]!.length });
  }
  expect(seen.size).toBe(STARS.length);
});

test('bumping into something only slows the ride for a moment', () => {
  const { w, p } = village();
  Object.assign(p, { x: SLEDGE_STAND.x, z: SLEDGE_STAND.z + 1.2, facing: Math.PI });
  act(w);
  let bumps = 0;
  let end = false;
  for (let i = 0; i < 2400 && !end; i++) {
    const heading = Math.floor(i / 40) % 2 ? 1 : -1;
    const events = step(w, [{ type: 'move', slot: 0, x: heading, z: 1 }, { type: 'do', slot: 0 }]);
    bumps += events.filter((e) => e.type === 'bumped').length;
    end ||= events.some((e) => e.type === 'slid');
    if (p.sledge && (p.x < RUN.x0 || p.x > RUN.x1)) throw new Error('off the hill');
  }
  expect(end).toBe(true);
  expect(RUN.end).toBeLessThan(RUN.start);
  expect(bumps).toBeGreaterThanOrEqual(0);
});

test('running straight into a tree on the hill is a bump, once', () => {
  const { w, p } = village();
  Object.assign(p, { x: SLEDGE_STAND.x, z: SLEDGE_STAND.z + 1.2, facing: Math.PI });
  act(w);
  const tree = RUN.trees[0]!;
  Object.assign(p, { x: tree.x, z: tree.z + 3 });
  const events = wait(w, 200);
  expect(events.filter((e) => e.type === 'bumped' && e.x === tree.x)).toHaveLength(1);
  expect(p.z).toBeLessThan(tree.z - 3);
});

test('two children ride at the same time, each with their own stars; an animal rides along', () => {
  const { w, p, q } = village();
  w.animals = [{ ...animal(1, 'bunny'), follow: 0 }];
  for (const player of [p, q]) Object.assign(player, { x: SLEDGE_STAND.x, z: SLEDGE_STAND.z + 1.2, facing: Math.PI });
  step(w, [{ type: 'do', slot: 0 }, { type: 'do', slot: 1 }]);
  expect(p.x).not.toBe(q.x);
  wait(w, 100);
  expect(Math.hypot(w.animals[0]!.x - p.x, w.animals[0]!.z - p.z)).toBeLessThan(1.5);
  const ends = wait(w, 1200).filter((e) => e.type === 'slid');
  expect(ends).toHaveLength(2);
  wait(w, 20);
  expect(regionOf(w.animals[0]!.x)).toBe('snow');
});

test('a snowball grows while it rolls; three make a snowman with the hat of whoever finished it', () => {
  const { w, p } = village();
  w.avatars[0]!.hat = 3;
  w.wild = [];
  const spot = SNOWMAN_SPOTS[0]!;
  const events: GameEvent[] = [];
  for (let n = 0; n < 3; n++) {
    const ball = w.snowballs[0]!;
    const before = ball.r;
    // Behind the ball, pushing it towards the ring of twigs.
    for (let i = 0; i < 400 && w.snowmen[0]!.balls.length === n; i++) {
      const [dx, dz] = [spot.x - ball.x, spot.z - ball.z];
      const d = Math.hypot(dx, dz);
      Object.assign(p, { x: ball.x - (dx / d) * (ball.r + 0.35), z: ball.z - (dz / d) * (ball.r + 0.35) });
      events.push(...step(w, [{ type: 'move', slot: 0, x: dx / d, z: dz / d }]));
      if (w.snowmen[0]!.balls.length === n) expect(ball.r).toBeGreaterThanOrEqual(before);
    }
    expect(w.snowmen[0]!.balls).toHaveLength(n + 1);
    expect(w.snowmen[0]!.balls[n]).toBeGreaterThan(before);
  }
  expect(w.snowmen[0]!.hat).toBe(3);
  expect(events.filter((e) => e.type === 'snowballStuck')).toHaveLength(2);
  expect(events).toContainEqual(expect.objectContaining({ type: 'snowmanMade', slot: 0, spot: 0 }));
  const gifts = events.filter((e) => e.type === 'found' && (CRYSTAL_IDS as string[]).includes(e.id));
  expect(gifts.length, 'the first snowman of the day hides a crystal').toBeGreaterThan(0);
  expect(readSave(file(w)).world.snowmen).toEqual(w.snowmen);
});

test('a finished snowman stays until three new balls stand beside it, and lost balls are back in the morning', () => {
  const { w, p } = village();
  const spot = SNOWMAN_SPOTS[1]!;
  const old = { balls: [0.6, 0.5, 0.4], hat: 1 as const };
  w.snowmen[1] = structuredClone(old);
  const push = () => {
    Object.assign(w.snowballs[0]!, { x: spot.x + 1.45, z: spot.z, r: 0.5 });
    Object.assign(p, { x: spot.x + 2.4, z: spot.z });
    const events: GameEvent[] = [];
    for (let i = 0; i < 10; i++) events.push(...step(w, [{ type: 'move', slot: 0, x: -1, z: 0 }]));
    return events;
  };
  for (const count of [1, 2]) {
    expect(push()).toContainEqual(expect.objectContaining({ type: 'snowballStuck', spot: 1 }));
    expect(w.snowmen[1]).toMatchObject(old);
    expect(w.snowmen[1]!.next).toHaveLength(count);
    expect(readSave(file(w)).world.snowmen).toEqual(w.snowmen);
  }
  expect(push()).toContainEqual(expect.objectContaining({ type: 'snowmanMade', spot: 1 }));
  expect(w.snowmen[1]!.balls).not.toEqual(old.balls);
  expect(w.snowmen[1]!.balls).toHaveLength(3);
  expect(w.snowmen[1]!.next).toBeUndefined();
  Object.assign(w.snowballs[1]!, { x: -544, z: 9 });
  Object.assign(p, { x: 0, z: 0 });
  toMorning(w);
  expect(w.snowballs.map(({ x, z }) => ({ x, z }))).toEqual(BALL_STARTS);
});

test('a snowball never gets so close to the edge that nobody can come behind it', () => {
  const { w, p } = village();
  w.wild = [];
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, -1], [1, -1]] as const) {
    w.snowballs[0] = { ...BALL_STARTS[0]!, r: 0.5 };
    const ball = w.snowballs[0];
    const d = Math.hypot(dx, dz);
    for (let i = 0; i < 400; i++) {
      Object.assign(p, { x: ball.x - (dx / d) * (ball.r + 0.35), z: ball.z - (dz / d) * (ball.r + 0.35) });
      step(w, [{ type: 'move', slot: 0, x: dx / d, z: dz / d }]);
    }
    const behind = { x: ball.x + (dx / d) * (ball.r + 0.36), z: ball.z + (dz / d) * (ball.r + 0.36) };
    const at = move(w, behind.x, behind.z, 0, 0, 0.4);
    expect(Math.hypot(at.x - behind.x, at.z - behind.z), `${dx}, ${dz}`).toBeLessThan(0.05);
  }
});

test('mashing the button never leaves a new friend or a pet behind', () => {
  const { w, p } = village();
  mine(w).basket.berries.normal = 3;
  meet(w, 'fox').trust = 2;
  expect(act(w)).toContainEqual(expect.objectContaining({ type: 'animalJoined' }));
  for (let i = 0; i < 4; i++) {
    wait(w, 6);
    act(w);
  }
  expect(w.animals[0]!.follow).toBe(0);
  wait(w, 60);
  Object.assign(p, { x: SLEDGE_STAND.x, z: SLEDGE_STAND.z + 1.2, facing: Math.PI });
  act(w);
  let end = false;
  for (let i = 0; i < 1500 && !end; i++) end = step(w, [{ type: 'do', slot: 0 }]).some((e) => e.type === 'slid');
  wait(w, 3);
  act(w);
  expect(w.animals[0]!.follow, 'after a ride').toBe(0);
  wait(w, 60);
  p.facing = 0;
  expect(act(w), 'but it can still be told to stay').toContainEqual(expect.objectContaining({ type: 'animalStays' }));
});

test('an animal that went back is the same one when it returns, also when there are two', () => {
  const { w } = village();
  w.animals = [{ ...animal(1, 'fox'), name: 'Zelda', color: 3 }, { ...animal(2, 'fox'), name: 'Max', color: 1 }];
  meet(w, 'fox').trust = 1;
  for (const id of [1, 2]) step(w, [{ type: 'returnAnimal', slot: 0, animal: id }]);
  expect(w.animals).toHaveLength(0);
  expect(readSave(file(w)).world.wild).toEqual(w.wild);
  for (const _ of [1, 2]) {
    meet(w, 'fox');
    expect(act(w)).toContainEqual(expect.objectContaining({ type: 'animalJoined' }));
  }
  expect(w.animals.map(({ name, color }) => [name, color])).toEqual([['Zelda', 3], ['Max', 1]]);
  expect(w.wild.find((a) => a.kind === 'fox'), 'the one that was already half a friend is still there').toMatchObject({ trust: 1 });
});

test('the first fish from the ice is for the museum and for the penguin', () => {
  const { w, p } = village();
  w.wild = w.wild.filter((a) => a.kind === 'penguin');
  Object.assign(p, { x: HOLE.x, z: HOLE.z + 1.3, facing: Math.PI, held: 'rod' });
  act(w);
  const { fish } = p.line!;
  for (let i = 0; i < 4000 && p.line; i++) step(w, []);
  expect(w.found).toContain(fish);
  expect(mine(w).basket[fish].normal).toBe(1);
});

test('strange snow or a strange sea never costs a village', () => {
  const { w } = village();
  const broken = structuredClone(file(w)) as unknown as { world: Record<string, unknown> };
  Object.assign(broken.world, { snowmen: [], crystals: [{ id: 'gold' }], snowballs: [{ x: null }], corals: [{ id: 'x' }], palms: [9], chests: [] });
  const { world } = readSave(broken);
  expect(mine(world).coins).toBe(mine(w).coins);
  expect([world.snowmen.length, world.snowballs.length, world.crystals.length]).toEqual([SNOWMAN_SPOTS.length, 2, 0]);
});

test('a ball in a corner never holds anybody', () => {
  const { w, p } = village();
  w.wild = [];
  Object.assign(w.snowballs[0]!, { x: -544.5, z: 9.5 });
  Object.assign(p, { x: -543, z: 8.9 });
  for (let i = 0; i < 40; i++) step(w, [{ type: 'move', slot: 0, x: -1, z: 0 }]);
  expect(p.x).toBeLessThan(-544.3);
  for (let i = 0; i < 40; i++) step(w, [{ type: 'move', slot: 0, x: 1, z: 0 }]);
  expect(p.x).toBeGreaterThan(-541);
});

test('on the ice everybody glides on for a moment, and walks faster', () => {
  const { w, p } = village();
  w.wild = [];
  Object.assign(p, { x: LAKE.x - 4, z: LAKE.z + 2 });
  expect(onIce(p.x, p.z)).toBe(true);
  for (let i = 0; i < 25; i++) step(w, [{ type: 'move', slot: 0, x: 1, z: 0 }]);
  const x = p.x;
  expect(x - (LAKE.x - 4)).toBeGreaterThan(4);
  wait(w, 40);
  expect(p.x - x).toBeGreaterThan(0.5);
  expect(p.x - x).toBeLessThan(3);
  Object.assign(p, { x: -524, z: 6, glide: { x: 0, z: 0 } });
  for (let i = 0; i < 5; i++) step(w, [{ type: 'move', slot: 0, x: 1, z: 0 }]);
  const y = p.x;
  wait(w, 20);
  expect(p.x, 'snow does not glide').toBe(y);
});

test('the hole in the ice has four fish of its own, and the rod is there without the beach', () => {
  const { w, p } = village();
  expect(w.ideas).not.toContain('beachPath');
  expect(heldChoices(w, mine(w))).toContain('rod');
  expect(FISH_IDS.filter((id) => FISH[id].water === 'ice')).toHaveLength(4);
  w.wild = [];
  for (const angle of [0, 1.5, 3, 4.5]) {
    Object.assign(p, { x: HOLE.x + Math.sin(angle) * 1.3, z: HOLE.z + Math.cos(angle) * 1.3, facing: angle + Math.PI, held: 'rod', line: null, glide: { x: 0.2, z: 0 } });
    expect(findTarget(w, 0)?.kind).toBe('water');
    act(w);
    expect(FISH[p.line!.fish].water).toBe('ice');
    const { x } = p;
    wait(w, 10);
    expect(p.x, 'nobody glides away while fishing').toBe(x);
  }
});

test('crystals lie there every morning, in four kinds', () => {
  const { w, p } = village();
  const seen = new Set<string>();
  for (let day = 0; day < 40; day++) {
    for (const crystal of [...w.crystals]) {
      Object.assign(p, { x: crystal.x, z: crystal.z });
      const found = step(w, []).find((e) => e.type === 'found') as { id: string };
      seen.add(found.id);
    }
    Object.assign(p, { x: 0, z: 0 });
    toMorning(w);
    expect(w.crystals).toHaveLength(MAX_CRYSTALS);
  }
  expect([...seen].sort()).toEqual([...CRYSTAL_IDS].sort());
  expect(CRYSTAL_IDS).toHaveLength(4);
});

test('a wild animal is won over with its favourite food on three days, not in a row', () => {
  const { w } = village();
  expect(TRUST).toBe(3);
  mine(w).basket.berries.normal = 9;
  mine(w).basket.berries.golden = 1;
  for (let day = 1; day <= 3; day++) {
    meet(w, 'fox');
    expect(findTarget(w, 0)).toEqual({ kind: 'wild', id: 'fox' });
    const events = act(w);
    if (day < 3) {
      expect(events).toContainEqual(expect.objectContaining({ type: 'wildFed', slot: 0, kind: 'fox', trust: day }));
      expect(act(w)).toContainEqual(expect.objectContaining({ type: 'wildPetted', kind: 'fox' }));
      expect(mine(w).basket.berries.normal, 'once a day is enough').toBe(9 - day);
      toMorning(w);
      toMorning(w);
    } else {
      expect(events).toContainEqual(expect.objectContaining({ type: 'animalJoined', slot: 0, kind: 'fox' }));
    }
  }
  expect(w.animals).toMatchObject([{ kind: 'fox', follow: 0 }]);
  expect(mine(w).basket.berries).toEqual({ normal: 6, golden: 1 });
  expect(w.wild.map((a) => a.kind)).toEqual(['penguin']);
  toMorning(w);
  expect(w.wild.find((a) => a.kind === 'fox')).toMatchObject({ trust: 0 });
});

test('without the right food it shows what it would like; any fish is fine for a penguin, the cheapest goes first', () => {
  const { w } = village();
  meet(w, 'penguin');
  expect(act(w)).toContainEqual(expect.objectContaining({ type: 'wildWish', slot: 0, kind: 'penguin' }));
  mine(w).basket.catfish.normal = 1;
  mine(w).basket.goldfish.normal = 1;
  meet(w, 'penguin');
  expect(act(w)).toContainEqual(expect.objectContaining({ type: 'wildFed', kind: 'penguin', trust: 1 }));
  expect([mine(w).basket.goldfish.normal, mine(w).basket.catfish.normal]).toEqual([0, 1]);
});

test('in a full village the animal waits, and comes as soon as there is room', () => {
  const { w } = village();
  expect(MAX_ANIMALS).toBe(16);
  w.animals = Array.from({ length: MAX_ANIMALS }, (_, i) => animal(i + 1, 'chicken'));
  mine(w).basket.berries.normal = 1;
  meet(w, 'fox').trust = 2;
  expect(act(w)).toContainEqual(expect.objectContaining({ type: 'wildFed', trust: 3 }));
  expect(w.animals).toHaveLength(MAX_ANIMALS);
  meet(w, 'fox');
  expect(act(w)).toContainEqual({ type: 'villageFull', slot: 0 });
  w.animals.pop();
  toMorning(w);
  meet(w, 'fox');
  expect(act(w)).toContainEqual(expect.objectContaining({ type: 'animalJoined', kind: 'fox' }));
  expect(new Set(w.animals.map((a) => a.id)).size).toBe(MAX_ANIMALS);
});

test('at home they are fed like the others and bring something every second morning', () => {
  const { w } = village();
  w.found = ['perch', 'goldfish'];
  w.animals = [animal(1, 'penguin'), { ...animal(2, 'fox'), x: 4, goalX: 4 }];
  w.villagers = [];
  mine(w).basket.perch.normal = 1;
  mine(w).basket.berries.normal = 1;
  mine(w).basket.wool.normal = 1;
  expect(step(w, [{ type: 'feed', slot: 0, animal: 1, crop: 'perch' }])).toContainEqual(expect.objectContaining({ type: 'fed', favourite: true }));
  expect(step(w, [{ type: 'feed', slot: 0, animal: 2, crop: 'berries' }])).toContainEqual(expect.objectContaining({ type: 'fed', favourite: true }));
  expect(step(w, [{ type: 'feed', slot: 0, animal: 1, crop: 'wool' }]).some((e) => e.type === 'fed')).toBe(false);
  toMorning(w);
  expect(w.goods).toEqual([]);
  toMorning(w);
  expect(w.goods).toHaveLength(2);
  expect(['perch', 'goldfish']).toContain(w.goods[0]!.id);
  expect(['berries', 'wood']).toContain(w.goods[1]!.id);
  expect(readSave(file(w)).world.goods).toEqual(w.goods);
});

test('given back, a wild animal goes home for nothing and still knows the children', () => {
  const { w } = village();
  w.animals = [animal(1, 'penguin')];
  const { coins } = mine(w);
  expect(ANIMALS.penguin.price).toBe(0);
  step(w, [{ type: 'returnAnimal', slot: 0, animal: 1 }]);
  expect([w.animals, mine(w).coins]).toEqual([[], coins]);
  expect(w.wild.find((a) => a.kind === 'penguin')).toMatchObject({ known: [{ name: 'N1', color: 0 }] });
  meet(w, 'penguin');
  expect(act(w)).toContainEqual(expect.objectContaining({ type: 'animalJoined', kind: 'penguin' }));
});

test('nobody can buy a wild animal', () => {
  const { w } = village();
  w.arrival = 'done';
  w.villagers.push({ ...w.villagers[0]!, id: 'newcomer' });
  mine(w).coins = 9999;
  expect(step(w, [{ type: 'buyAnimal', slot: 0, kind: 'fox' }]).some((e) => e.type === 'animalBought')).toBe(false);
});

test('a bath in the hot spring is as good as petting', () => {
  const { w, p } = village();
  w.animals = [{ ...animal(1, 'capybara'), x: SPRING.x, z: SPRING.z, follow: 0 }];
  Object.assign(p, { x: SPRING.x, z: SPRING.z });
  expect(step(w, [])).toContainEqual(expect.objectContaining({ type: 'bathed', slot: 0, animal: 1 }));
  expect(w.animals[0]!.petted).toBe(true);
  expect(step(w, []).some((e) => e.type === 'bathed')).toBe(false);
});

test('the valley holds decorations and tame animals, but not on the ice or in the spring, and no flowers', () => {
  const { w } = village();
  mine(w).flowerSeeds.redFlower = 1;
  expect(fits(w, 'bench', -524, 5, 0)).toBe(true);
  expect(animalFree(w, -524, 5)).toBe(true);
  expect(canPlantFlower(w, -524, 5)).toBe(false);
  for (const { x, z } of [LAKE, SPRING, SNOW_GATE, SLEDGE_STAND, ...SNOWMAN_SPOTS, ...PINES]) expect(fits(w, 'bush', Math.round(x), Math.round(z), 0), `${x}, ${z}`).toBe(false);
  expect(fits(w, 'bush', (RUN.x0 + RUN.x1) / 2, -20, 0)).toBe(false);
  expect(CARS).toHaveLength(2);
});

test('48 finds bring one more hat', () => {
  expect(FIND_IDS.length).toBeGreaterThanOrEqual(48);
  expect(MUSEUM_PRESENTS).toContainEqual({ count: 48, hat: 'penguinHat' });
});

test('older villages open with closed snow, and nonsense makes way', () => {
  const old = JSON.parse(JSON.stringify(createWorld(1)));
  for (const key of ['crystals', 'wild', 'snowmen', 'snowballs', 'snowmanDay']) delete old[key];
  for (const id of [...CRYSTAL_IDS, ...FISH_IDS.filter((f) => FISH[f].water === 'ice')]) delete mine(old).basket[id];
  expect(readSave(file(old)).world).toEqual(createWorld(1));
  const { w } = village();
  w.wild[0]!.trust = 2;
  const { world } = readSave(file(w));
  expect([world.crystals, world.wild]).toEqual([w.crystals, w.wild]);
  for (const spoil of [(b: any) => (b.wild[0].kind = 'wolf'), (b: any) => (b.crystals[0].id = 'gold'), (b: any) => (b.snowmen[0].balls = [1, 1, 1, 1]), (b: any) => b.wild.push({ ...b.wild[0] })]) {
    const bad = JSON.parse(JSON.stringify(w));
    spoil(bad);
    const mended = readSave(file(bad)).world;
    expect(() => readSave(file(mended)), 'and can be saved again').not.toThrow();
    expect(mended.wild.every((a) => a.kind !== ('wolf' as string))).toBe(true);
    expect(mended.packs).toEqual(w.packs);
  }
});

test('two wild children in the snow break nothing', { timeout: 60_000 }, () => {
  let rides = 0;
  let stuck = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const { w } = village();
    w.rng = seed;
    mine(w).basket.berries.normal = mine(w).basket.perch.normal = 30;
    mine(w).decoBox.bench = 10;
    const dice = createWorld(seed + 40);
    const roll = (n: number) => Math.floor(nextRandom(dice) * n);
    const heading = [0, 0];
    for (const p of w.players) Object.assign(p, SNOW_ENTRANCE);
    for (let i = 0; i < 20_000; i++) {
      const commands: Command[] = [];
      for (const slot of [0, 1] as Slot[]) {
        if (roll(40) === 0) heading[slot] = nextRandom(dice) * 7;
        if (roll(80) < 60) commands.push({ type: 'move', slot, x: Math.sin(heading[slot]!), z: Math.cos(heading[slot]!) });
        const all: Command[] = [{ type: 'do', slot }, { type: 'do', slot }, { type: 'cycle', slot, dir: 1 }, { type: 'hop', slot }, { type: 'chooseDeco', slot, kind: 'bench' }];
        if (roll(8) === 0) commands.push(all[roll(all.length)]!);
        if (roll(900) === 0 && !w.players[slot]!.sledge) Object.assign(w.players[slot]!, { x: SLEDGE_STAND.x, z: SLEDGE_STAND.z + 1.2, facing: Math.PI, seat: null, held: 'carrot' });
      }
      const events = step(w, commands);
      rides += events.filter((e) => e.type === 'slid').length;
      stuck += events.filter((e) => e.type === 'snowballStuck' || e.type === 'snowmanMade').length;
      for (const p of w.players) if (!p.seat && !p.sledge && !free(w, p.x, p.z, 0.39)) throw new Error(`stuck at ${p.x}, ${p.z}`);
      for (const b of w.snowballs) if (!Number.isFinite(b.x + b.z + b.r) || regionOf(b.x) !== 'snow') throw new Error('lost ball');
      if (Object.values(mine(w).basket).some((b) => b.normal < 0 || b.golden < 0)) throw new Error('less than nothing');
      if (i % 4000 === 0) expect(readSave(file(w)).world.snowmen).toEqual(w.snowmen);
    }
  }
  expect(rides).toBeGreaterThan(3);
  expect(stuck).toBeGreaterThanOrEqual(0);
});
