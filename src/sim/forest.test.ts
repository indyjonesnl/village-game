import { expect, test } from 'vitest';
import { FOREST_ENTRANCE, FOREST_GATE, KNOCKS, LOG_TREES, MAX_FORAGE, MAX_INSECTS } from '../data/forest';
import { FIND_IDS, INSECT_IDS, INSECTS, MUSEUM_PRESENTS } from '../data/finds';
import { PLACES } from '../data/layout';
import { readSave } from '../save/format';
import { fits } from './decorations';
import { basketCount, basketValue, sellPrice } from './economy';
import { canFence } from './fences';
import { canPlantFlower } from './flowers';
import { fillInsects } from './forest';
import { free, move } from './house';
import { heldChoices } from './players';
import { regionOf } from './regions';
import { nextRandom } from './rng';
import { type Command, type GameEvent, step } from './step';
import { findTarget } from './targeting';
import { mine, payFor, testAvatar } from './testing';
import { HOUR, MORNING } from './time';
import type { FlowerId, InsectId, Slot, World } from './types';
import { createWorld } from './world';

const file = (world: World) => ({ format: 'village-game', version: 2, savedAt: 1, picture: '', world });
function village(open = true) {
  const w = createWorld(1);
  step(w, [{ type: 'join', slot: 0, avatar: testAvatar('a') }, { type: 'join', slot: 1, avatar: testAvatar('b') }]);
  if (open) w.ideas.push('sunflower', 'forestPath');
  return { w, p: w.players[0]!, q: w.players[1]! };
}
const act = (w: World, slot: Slot = 0) => step(w, [{ type: 'do', slot }]);
const toMorning = (w: World) => {
  w.clock = MORNING - 1;
  return step(w, []);
};
/** A child with the net, and one insect right in front. */
function catcher(kind: InsectId = 'grasshopper') {
  const v = village();
  Object.assign(v.p, { x: -188, z: 0, facing: 0, held: 'net', still: 100 });
  v.w.insects = [{ id: 1, kind, x: -188, z: 1, toX: -188, toZ: 1, rest: 1000, misses: 0 }];
  return v;
}

test('the idea opens the gate; one child goes to the forest and back while the other stays', () => {
  const { w, p, q } = village(false);
  Object.assign(p, { x: PLACES.forestGate.x + 1, z: PLACES.forestGate.z, facing: -Math.PI / 2 });
  expect(findTarget(w, 0)).toBeNull();
  w.ideas.push('sunflower', 'bigField');
  mine(w).coins = 200;
  w.deeds.plant = 40;
  expect(payFor(w, 'forestPath')).toContainEqual({ type: 'ideaBought', slot: 0, id: 'forestPath' });
  expect(findTarget(w, 0)).toEqual({ kind: 'gate', to: 'forest' });
  expect(act(w)).toContainEqual({ type: 'travelled', slot: 0, to: 'forest' });
  expect([regionOf(p.x), regionOf(q.x)]).toEqual(['forest', 'village']);
  expect(act(w).some((e) => e.type === 'travelled'), 'pressing twice does not bounce').toBe(false);
  Object.assign(p, { x: FOREST_GATE.x - 1.2, z: FOREST_GATE.z, facing: Math.PI / 2 });
  expect(act(w)).toContainEqual({ type: 'travelled', slot: 0, to: 'village' });
  expect([regionOf(p.x), Math.abs(p.x - PLACES.forestGate.x) < 3]).toEqual(['village', true]);
  expect(act(w).some((e) => e.type === 'travelled')).toBe(false);
});

test('there is something to find at once: insects, logs, mushrooms and berries', () => {
  const { w } = village(false);
  toMorning(w);
  expect([w.insects, w.forage, w.logs.some((n) => n > 0)]).toEqual([[], [], false]);
  w.ideas.push('sunflower', 'bigField');
  mine(w).coins = 200;
  w.deeds.plant = 40;
  payFor(w, 'forestPath');
  expect(w.forage).toHaveLength(MAX_FORAGE);
  expect(new Set(w.forage.map((f) => f.id)).size).toBe(2);
  expect(w.logs).toEqual(LOG_TREES.map(() => KNOCKS));
  expect(w.insects.filter((i) => regionOf(i.x) === 'forest').length).toBeGreaterThan(2);
  for (const { x, z } of [...w.forage, ...w.insects]) expect(free(w, x, z, 0.3)).toBe(true);
});

test('nobody gets stuck in the forest, and the far side of the brook can be reached over the bridge', () => {
  const { w } = village();
  const dice = createWorld(9);
  let at = { ...FOREST_ENTRANCE };
  for (let i = 0; i < 30_000; i++) {
    const angle = Math.floor(i / 60) * 2.4;
    at = move(w, at.x, at.z, Math.sin(angle) * 0.2, Math.cos(angle) * 0.2, 0.4);
    if (!free(w, at.x, at.z, 0.4) || regionOf(at.x) !== 'forest') throw new Error(`off the map at ${at.x}, ${at.z}`);
    if (nextRandom(dice) < 0.001) at = { ...FOREST_ENTRANCE };
  }
  at = { x: -194, z: 0 };
  for (let i = 0; i < 60; i++) at = move(w, at.x, at.z, -0.2, 0, 0.4);
  expect(at.x).toBeLessThan(-201);
});

test('the net waits in every hand once the forest is open', () => {
  const { w } = village(false);
  expect(heldChoices(w, mine(w))).not.toContain('net');
  w.ideas.push('forestPath');
  expect(heldChoices(w, mine(w))).toContain('net');
});

test('a resting insect is caught with one swing, and only with the net', () => {
  const { w, p } = catcher();
  p.held = 'carrot';
  expect(findTarget(w, 0)?.kind).not.toBe('insect');
  p.held = 'net';
  expect(findTarget(w, 0)).toMatchObject({ kind: 'insect', id: 1 });
  expect(act(w)).toContainEqual(expect.objectContaining({ type: 'found', slot: 0, id: 'grasshopper', first: true, golden: false }));
  expect([w.insects.some((i) => i.id === 1), w.found, w.deeds.finds]).toEqual([false, ['grasshopper'], 1]);
});

test('a swing at a flying insect misses, and after three misses it can always be caught', () => {
  const { w, p } = catcher();
  for (let n = 1; n <= 3; n++) {
    const insect = w.insects[0]!;
    Object.assign(insect, { x: p.x, z: p.z + 1, toX: p.x + 2, toZ: p.z + 1, rest: 0 });
    expect(act(w)).toContainEqual(expect.objectContaining({ type: 'netMissed', slot: 0 }));
    expect(insect.misses).toBe(n);
  }
  const insect = w.insects[0]!;
  const { x, z } = insect;
  for (let i = 0; i < 600; i++) step(w, []);
  expect([insect.x, insect.z], 'it stays put now').toEqual([x, z]);
  expect(act(w)).toContainEqual(expect.objectContaining({ type: 'found', id: 'grasshopper' }));
});

test('a child who only runs and hammers the button still catches insects', () => {
  const { w, p } = village();
  fillInsects(w);
  p.held = 'net';
  let caught = 0;
  for (let i = 0; i < 12_000; i++) {
    const near = w.insects.filter((n) => regionOf(n.x) === 'forest' && n.x > -196).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (i === 0) Object.assign(p, FOREST_ENTRANCE);
    const commands: Command[] = near ? [{ type: 'move', slot: 0, x: near.x - p.x, z: near.z - p.z }] : [];
    if (i % 5 === 0 && findTarget(w, 0)?.kind === 'insect') commands.push({ type: 'do', slot: 0 });
    caught += step(w, commands).filter((e) => e.type === 'found').length;
  }
  expect(caught).toBeGreaterThan(8);
});

test('standing still before the swing gives golden insects more often', () => {
  const golden = (still: number) => {
    const { w, p } = catcher();
    w.found = [...FIND_IDS];
    let count = 0;
    for (let i = 0; i < 800; i++) {
      w.insects = [{ id: 1, kind: 'grasshopper', x: p.x, z: p.z + 1, toX: p.x, toZ: p.z + 1, rest: 1000, misses: 0 }];
      p.still = still;
      const caught = act(w).find((e) => e.type === 'found') as { golden: boolean };
      if (caught.golden) count++;
    }
    return count;
  };
  const [rushed, quiet] = [golden(0), golden(40)];
  expect(rushed).toBeGreaterThan(5);
  expect(quiet).toBeGreaterThan(rushed * 1.7);
});

test('who comes depends on the place, the hour and the flowers', () => {
  const visitors = (clock: number, flowers: FlowerId[]) => {
    const { w } = village();
    w.flowers = flowers.map((kind, i) => ({ kind, gx: -20 + i, gz: 20, bloom: true, wet: false, tries: 0 }));
    const seen = new Set<InsectId>();
    for (let i = 0; i < 200; i++) {
      w.clock = clock;
      w.insects = [];
      fillInsects(w);
      for (const insect of w.insects) {
        expect(regionOf(insect.x)).toBe(INSECTS[insect.kind].home);
        seen.add(insect.kind);
      }
      for (const home of ['forest', 'village'] as const) expect(w.insects.filter((n) => regionOf(n.x) === home).length).toBeLessThanOrEqual(MAX_INSECTS[home]);
    }
    return [...seen].sort();
  };
  const expected = (when: 'day' | 'night', flowers: FlowerId[]) =>
    INSECT_IDS.filter((id) => (INSECTS[id].when ?? when) === when && (!INSECTS[id].flower || flowers.includes(INSECTS[id].flower!))).sort();
  const all: FlowerId[] = ['orangeFlower', 'purpleFlower', 'greenFlower', 'rainbowFlower'];
  expect(visitors(12 * HOUR, [])).toEqual(expected('day', []));
  expect(visitors(23 * HOUR, [])).toEqual(expected('night', []));
  expect(visitors(12 * HOUR, all)).toEqual(expected('day', all));
  expect(INSECT_IDS).toHaveLength(12);
  expect(INSECT_IDS.filter((id) => INSECTS[id].home === 'forest')).toHaveLength(7);
  expect(INSECT_IDS.flatMap((id) => INSECTS[id].flower ?? []).sort()).toEqual([...all].sort());
});

test('a butterfly comes to its flower, also while a child waits beside it with the net', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const { w, p } = village();
    w.rng = seed;
    w.clock = 9 * HOUR;
    w.flowers = [{ kind: 'orangeFlower', gx: -10, gz: 19, bloom: true, wet: false, tries: 0 }];
    Object.assign(p, { x: -10, z: 20.5, facing: Math.PI, held: 'net' });
    let nearest = Infinity;
    let first: { x: number; z: number } | null = null;
    for (let i = 0; i < 2400; i++) {
      step(w, []);
      const monarch = w.insects.find((n) => n.kind === 'monarch');
      if (!monarch) continue;
      first ??= { x: monarch.x, z: monarch.z };
      nearest = Math.min(nearest, Math.hypot(monarch.x + 10, monarch.z - 19));
    }
    expect(nearest, `village ${seed}`).toBeLessThan(0.6);
    expect(Math.hypot(first!.x - p.x, first!.z - p.z), 'it flies in from further away').toBeGreaterThan(3);
  }
});

test('with all flowers in bloom there is room for every insect of the village, the rarest too', () => {
  const { w } = village();
  w.clock = 9 * HOUR;
  w.flowers = (['orangeFlower', 'purpleFlower', 'greenFlower', 'rainbowFlower'] as const).map((kind, i) => ({ kind, gx: -12 + i * 3, gz: 20, bloom: true, wet: false, tries: 0 }));
  for (let i = 0; i < 2400; i++) step(w, []);
  expect(w.insects.map((n) => n.kind).filter((kind) => INSECTS[kind].home === 'village').sort()).toEqual(['ladybird', 'mantis', 'monarch', 'peacock', 'rainbowButterfly']);
});

test('insects of the day make way for those of the night, but never under a child\'s nose', () => {
  const { w, p } = catcher('bumblebee');
  w.clock = 23 * HOUR;
  for (let i = 0; i < 600; i++) step(w, []);
  expect(w.insects.some((i) => i.kind === 'bumblebee')).toBe(true);
  Object.assign(p, { x: 0, z: 0 });
  for (let i = 0; i < 600; i++) step(w, []);
  expect(w.insects.some((i) => i.kind === 'bumblebee')).toBe(false);
  expect(w.insects.length).toBeGreaterThan(2);
});

test('three knocks give a log; the tree stays and has another one next morning', () => {
  const { w, p } = village();
  toMorning(w);
  const tree = LOG_TREES[3]!;
  Object.assign(p, { x: tree.x, z: tree.z + 1.2, facing: Math.PI });
  w.insects = [];
  expect(findTarget(w, 0)).toEqual({ kind: 'tree', index: 3 });
  expect(act(w)).toContainEqual({ type: 'knocked', slot: 0, tree: 3, x: tree.x, z: tree.z, log: false });
  act(w);
  expect(mine(w).basket.wood.normal).toBe(0);
  expect(act(w)).toContainEqual({ type: 'knocked', slot: 0, tree: 3, x: tree.x, z: tree.z, log: true });
  expect([mine(w).basket.wood.normal, findTarget(w, 0)]).toEqual([1, null]);
  toMorning(w);
  expect(findTarget(w, 0)).toEqual({ kind: 'tree', index: 3 });
});

test('mushrooms and berries are picked by walking over them, and come back in the morning', () => {
  const { w, p } = village();
  toMorning(w);
  const [first] = w.forage;
  Object.assign(p, { x: first!.x, z: first!.z });
  expect(step(w, [])).toContainEqual({ type: 'foraged', slot: 0, ...first });
  expect(mine(w).basket[first!.id].normal).toBeGreaterThan(0);
  Object.assign(p, { x: 0, z: 0 });
  toMorning(w);
  expect(w.forage).toHaveLength(MAX_FORAGE);
});

test('selling everything keeps the wood; it is only sold by itself', () => {
  const { w } = village();
  mine(w).basket.wood.normal = 3;
  expect([basketCount(mine(w)), basketValue(mine(w))]).toEqual([0, 0]);
  mine(w).basket.mushroom.normal = 2;
  step(w, [{ type: 'sell', slot: 0, crop: 'all' }]);
  expect([mine(w).basket.wood.normal, mine(w).basket.mushroom.normal, mine(w).coins]).toEqual([3, 0, 2 * sellPrice('mushroom')]);
  Object.assign(w.players[0]!, { x: PLACES.crate.x, z: PLACES.crate.z + 1.2, facing: Math.PI });
  w.villagers = [];
  expect(act(w), 'the crate also opens for wood alone').toContainEqual({ type: 'openMenu', slot: 0, menu: 'sell' });
  step(w, [{ type: 'sell', slot: 0, crop: 'wood' }]);
  expect(mine(w).basket.wood.normal).toBe(2);
});

test('the clearing holds decorations and fences, but not the gate, the brook or the bridge, and no flowers', () => {
  const { w } = village();
  mine(w).flowerSeeds.redFlower = 1;
  expect(fits(w, 'bench', -186, 0, 0)).toBe(true);
  expect(canFence(w, -186, 0)).toBe(true);
  expect(canPlantFlower(w, -186, 0)).toBe(false);
  expect(fits(w, 'bush', Math.round(FOREST_GATE.x) - 1, FOREST_GATE.z, 0)).toBe(false);
  expect(fits(w, 'bush', -198, 6, 0)).toBe(false);
  expect(fits(w, 'bush', -196, 0, 0)).toBe(false);
  w.decorations = [{ id: 1, kind: 'bench', gx: -186, gz: 0, turn: 0, color: 0 }];
  expect(readSave(file(w)).world.decorations).toHaveLength(1);
});

test('an animal that follows comes along, and the brook has fish', () => {
  const { w, p } = village();
  w.animals = [{ id: 1, kind: 'bunny', name: 'Pip', color: 0, x: -21, z: 0, facing: 0, goalX: 0, goalZ: 0, waitTicks: 0, follow: 0, petted: true, fed: 0, days: 0 }];
  Object.assign(p, { x: PLACES.forestGate.x + 1, z: PLACES.forestGate.z, facing: -Math.PI / 2 });
  act(w);
  for (let i = 0; i < 40; i++) step(w, []);
  expect(regionOf(w.animals[0]!.x)).toBe('forest');
  expect(regionOf(readSave(file(w)).world.animals[0]!.x)).toBe('forest');
  w.animals = [];
  Object.assign(p, { x: -196.2, z: 5, facing: -Math.PI / 2, held: 'rod' });
  w.ideas.push('beachPath');
  expect(findTarget(w, 0)).toMatchObject({ kind: 'water' });
});

test('24 finds bring one more hat, and earlier presents stay where they were', () => {
  expect(MUSEUM_PRESENTS.slice(0, 5).map((p) => p.count)).toEqual([4, 8, 12, 18, 24]);
  const { w } = village();
  w.villagers.push({ ...w.villagers[0]!, id: 'curator' });
  w.found = [...FIND_IDS];
  w.given = FIND_IDS.slice(0, 23);
  expect(step(w, [{ type: 'donate', slot: 0, id: FIND_IDS[23]! }])).toContainEqual({ type: 'gift', hat: 'ladybirdHat' });
});

test('older villages open with a closed forest, and nonsense is refused', () => {
  const old = JSON.parse(JSON.stringify(createWorld(1)));
  for (const key of ['insects', 'forage', 'logs']) delete old[key];
  for (const id of [...INSECT_IDS, 'wood', 'mushroom', 'berries', 'forestPie']) delete old.chest.basket[id];
  expect(readSave(file(old)).world).toEqual(createWorld(1));
  const { w } = village();
  toMorning(w);
  w.logs[1] = 1;
  const { world } = readSave(file(w));
  expect([world.forage, world.logs]).toEqual([w.forage, w.logs]);
  w.forage[0]!.id = 'gold' as 'berries';
  expect(() => readSave(file(w))).toThrow();
});

test('two wild children in the forest break nothing', { timeout: 60_000 }, () => {
  let caught = 0;
  let logs = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const { w } = village();
    w.rng = seed;
    mine(w).decoBox.bench = mine(w).decoBox.bush = 20;
    mine(w).fencePieces = 20;
    const dice = createWorld(seed + 70);
    const roll = (n: number) => Math.floor(nextRandom(dice) * n);
    const heading = [0, 0];
    for (const p of w.players) Object.assign(p, FOREST_ENTRANCE);
    toMorning(w);
    for (let i = 0; i < 20_000; i++) {
      const commands: Command[] = [];
      for (const slot of [0, 1] as Slot[]) {
        if (roll(40) === 0) heading[slot] = nextRandom(dice) * 7;
        if (roll(80) < 60) commands.push({ type: 'move', slot, x: Math.sin(heading[slot]!), z: Math.cos(heading[slot]!) });
        const all: Command[] = [{ type: 'do', slot }, { type: 'do', slot }, { type: 'cycle', slot, dir: 1 }, { type: 'hop', slot }, { type: 'chooseDeco', slot, kind: roll(2) ? 'bench' : 'bush' }];
        if (roll(8) === 0) commands.push(all[roll(all.length)]!);
        if (roll(1500) === 0) Object.assign(w.players[slot]!, FOREST_ENTRANCE, { seat: null });
      }
      const events: GameEvent[] = step(w, commands);
      caught += events.filter((e) => e.type === 'found').length;
      logs += events.filter((e) => e.type === 'knocked' && e.log).length;
      for (const p of w.players) if (!p.seat && regionOf(p.x) === 'forest' && !free(w, p.x, p.z, 0.39)) throw new Error(`stuck at ${p.x}, ${p.z}`);
      if (Object.values(mine(w).basket).some((b) => b.normal < 0 || b.golden < 0)) throw new Error('less than nothing');
      if (w.insects.length > MAX_INSECTS.forest + MAX_INSECTS.village) throw new Error('a plague');
      if (i % 4000 === 0) expect(readSave(file(w)).world.found).toEqual(w.found);
    }
  }
  expect(caught).toBeGreaterThan(3);
  expect(logs).toBeGreaterThan(3);
});
