import { expect, test } from 'vitest';
import { BEACH_ENTRANCE, BEACH_GATE, JETTY, SHORE } from '../data/beach';
import { MUSEUM_DESK } from '../data/interiors';
import { FIND_IDS, FISH, FISH_IDS, MUSEUM_PRESENTS, SHELL_IDS } from '../data/finds';
import { PLACES, POND } from '../data/layout';
import { readSave } from '../save/format';
import { isBeach } from './beach';
import { fits } from './decorations';
import { sellPrice } from './economy';
import { canFence } from './fences';
import { free, isIndoors, move } from './house';
import { heldChoices } from './players';
import { nextRandom } from './rng';
import { type Command, type GameEvent, step } from './step';
import { findTarget } from './targeting';
import { mine, payFor, testAvatar } from './testing';
import { DAY, HOUR, MORNING } from './time';
import type { Slot, World } from './types';
import { createWorld } from './world';

const file = (world: World) => ({ format: 'village-game', version: 2, savedAt: 1, picture: '', world });
function village(open = true) {
  const w = createWorld(1);
  step(w, [{ type: 'join', slot: 0, avatar: testAvatar('a') }, { type: 'join', slot: 1, avatar: testAvatar('b') }]);
  if (open) w.ideas.push('sunflower', 'strawberry', 'beachPath');
  return { w, p: w.players[0]!, q: w.players[1]! };
}
const act = (w: World, slot: Slot = 0) => step(w, [{ type: 'do', slot }]);
const atGate = (w: World) => Object.assign(w.players[0]!, { x: PLACES.beachGate.x, z: PLACES.beachGate.z - 1.2, facing: 0, held: 'carrot' });
const toMorning = (w: World) => {
  w.clock = MORNING - 1;
  return step(w, []);
};
/** At the end of the jetty with the rod, looking out to sea. */
const angler = (open = true) => {
  const v = village(open);
  Object.assign(v.p, { x: (JETTY.x0 + JETTY.x1) / 2, z: JETTY.z0 + 0.5, facing: Math.PI, held: 'rod' });
  return v;
};
const until = (w: World, type: GameEvent['type'], limit = 2000) => {
  for (let i = 0; i < limit; i++) {
    const found = step(w, []).find((e) => e.type === type);
    if (found) return found;
  }
  throw new Error(`no ${type}`);
};

test('the gate opens with its idea; one child goes to the beach and back while the other stays', () => {
  const { w, p, q } = village(false);
  atGate(w);
  expect(findTarget(w, 0)).toBeNull();
  w.ideas.push('beachPath');
  expect(findTarget(w, 0)).toEqual({ kind: 'gate', to: 'beach' });
  expect(act(w)).toContainEqual({ type: 'travelled', slot: 0, to: 'beach' });
  expect([isBeach(p.x), isBeach(q.x), isIndoors(p.x)]).toEqual([true, false, false]);
  expect(act(w).some((e) => e.type === 'travelled'), 'pressing twice does not bounce').toBe(false);
  Object.assign(p, { x: BEACH_GATE.x, z: BEACH_GATE.z - 1.2, facing: 0 });
  expect(act(w)).toContainEqual({ type: 'travelled', slot: 0, to: 'village' });
  expect(isBeach(p.x)).toBe(false);
  expect(act(w).some((e) => e.type === 'travelled')).toBe(false);
});

test('buying the idea puts the first shells on the sand; every morning there are six again', () => {
  const { w, p } = village(false);
  w.ideas.push('strawberry');
  mine(w).coins = 150;
  w.deeds.harvest = 20;
  toMorning(w);
  expect(w.shells).toEqual([]);
  payFor(w, 'beachPath');
  expect(w.shells).toHaveLength(6);
  const [shell] = w.shells;
  Object.assign(p, { x: shell!.x, z: shell!.z });
  expect(step(w, [])).toContainEqual({ type: 'found', slot: 0, id: shell!.id, golden: false, first: true, x: shell!.x, z: shell!.z });
  expect([w.found, w.deeds.finds]).toEqual([[shell!.id], 1]);
  Object.assign(p, { x: 0, z: 0 });
  toMorning(w);
  expect(w.shells).toHaveLength(6);
  for (const s of w.shells) expect(free(w, s.x, s.z, 0.3)).toBe(true);
});

test('the first of each kind is kept for the museum, the rest goes in the basket', () => {
  const { w, p } = village();
  for (let i = 0; i < 3; i++) {
    w.shells = [{ id: 'conch', golden: false, x: p.x, z: p.z }];
    step(w, []);
  }
  expect([w.found, mine(w).basket.conch.normal]).toEqual([['conch'], 2]);
  step(w, [{ type: 'sell', slot: 0, crop: 'all' }]);
  expect([w.found, mine(w).coins]).toEqual([['conch'], 2 * sellPrice('conch')]);
});

test('sand holds decorations and fences, but not the gate, the sea or the jetty', () => {
  const { w } = village();
  const x = Math.round(BEACH_ENTRANCE.x) + 6;
  expect(fits(w, 'bench', x, SHORE + 5, 0)).toBe(true);
  expect(canFence(w, x, SHORE + 5)).toBe(true);
  expect(fits(w, 'bench', Math.round(BEACH_GATE.x), Math.round(BEACH_GATE.z) - 1, 0)).toBe(false);
  expect(fits(w, 'bench', x, SHORE - 3, 0)).toBe(false);
  expect(fits(w, 'bush', Math.round((JETTY.x0 + JETTY.x1) / 2), SHORE - 3, 0)).toBe(false);
  w.decorations = [{ id: 1, kind: 'bench', gx: x, gz: SHORE + 5, turn: 0, color: 0 }];
  expect(readSave(file(w)).world.decorations).toHaveLength(1);
});

test('nobody walks into the sea or gets stuck on the beach, and the jetty can be walked', () => {
  const { w } = village();
  const dice = createWorld(9);
  let at = { ...BEACH_ENTRANCE };
  let far = 0;
  for (let i = 0; i < 30_000; i++) {
    const angle = Math.floor(i / 60) * 2.4;
    at = move(w, at.x, at.z, Math.sin(angle) * 0.2, Math.cos(angle) * 0.2, 0.4);
    if (!free(w, at.x, at.z, 0.4) || !isBeach(at.x)) throw new Error(`off the beach at ${at.x}, ${at.z}`);
    if (nextRandom(dice) < 0.001) at = { x: (JETTY.x0 + JETTY.x1) / 2, z: SHORE + 1 };
  }
  at = { x: (JETTY.x0 + JETTY.x1) / 2, z: SHORE + 1 };
  for (let i = 0; i < 100; i++) at = move(w, at.x, at.z, 0, -0.2, 0.4);
  far = at.z;
  expect(far).toBeLessThan(JETTY.z0 + 0.6);
});

test('an animal that follows comes along', () => {
  const { w } = village();
  w.animals = [{ id: 1, kind: 'capybara', name: 'Pip', color: 0, x: 0, z: 21, facing: 0, goalX: 0, goalZ: 0, waitTicks: 0, follow: 0, petted: true, fed: 0, days: 0 }];
  atGate(w);
  act(w);
  for (let i = 0; i < 40; i++) step(w, []);
  expect(isBeach(w.animals[0]!.x)).toBe(true);
  expect(isBeach(readSave(file(w)).world.animals[0]!.x)).toBe(true);
});

test('the rod waits in every hand once the beach is open, and never plants anything', () => {
  const { w, p } = village(false);
  expect(heldChoices(w, mine(w))).not.toContain('rod');
  w.ideas.push('beachPath');
  expect(heldChoices(w, mine(w))).toContain('rod');
  Object.assign(p, { x: -8.25, z: 0, facing: Math.PI, held: 'rod' });
  w.villagers = [];
  act(w);
  expect(w.tiles.every((t) => !t.crop)).toBe(true);
});

test('cast, wait for the splash, press: a fish', () => {
  const { w, p } = angler();
  expect(findTarget(w, 0)).toMatchObject({ kind: 'water' });
  expect(act(w)).toContainEqual(expect.objectContaining({ type: 'cast', slot: 0 }));
  expect(p.line).not.toBeNull();
  expect(act(w), 'a second press at once does no harm').toEqual([]);
  until(w, 'fishBites');
  const [caught] = act(w);
  expect(caught).toMatchObject({ type: 'found', slot: 0, first: true, golden: false });
  expect(FISH_IDS).toContain((caught as { id: string }).id);
  expect(p.line).toBeNull();
});

test('too early or too late only means another bite, and after three misses the fish hooks itself', () => {
  const { w, p } = angler();
  act(w);
  for (let i = 0; i < 20; i++) step(w, []);
  expect(act(w)).toContainEqual(expect.objectContaining({ type: 'fishAway', slot: 0 }));
  until(w, 'fishAway');
  until(w, 'fishAway');
  expect(p.line!.misses).toBe(3);
  for (let i = 0; i < 5; i++) act(w);
  expect(until(w, 'found')).toMatchObject({ slot: 0 });
});

test('a child who only hammers the button still catches fish', () => {
  const { w } = angler();
  let caught = 0;
  for (let i = 0; i < 4000; i++) caught += (i % 4 ? step(w, []) : act(w)).filter((e) => e.type === 'found').length;
  expect(caught).toBeGreaterThan(5);
});

test('walking away, hopping or taking something else reels in', () => {
  const { w, p } = angler();
  for (const command of [{ type: 'move', slot: 0, x: 0, z: 1 }, { type: 'hop', slot: 0 }, { type: 'cycle', slot: 0, dir: 1 }] as Command[]) {
    Object.assign(p, { x: (JETTY.x0 + JETTY.x1) / 2, z: JETTY.z0 + 0.5, facing: Math.PI, held: 'rod', hopTicks: 0 });
    act(w);
    expect(p.line, command.type).not.toBeNull();
    step(w, [command]);
    expect(p.line, command.type).toBeNull();
  }
});

test('the pond has its own fish, and some fish only come by day or by night', () => {
  const catches = (place: 'pond' | 'sea', clock: number) => {
    const { w, p } = angler();
    if (place === 'pond') Object.assign(p, { x: POND.x, z: POND.z + POND.r + 0.5 });
    w.villagers = [];
    const seen = new Set<string>();
    for (let i = 0; i < 150; i++) {
      w.clock = clock;
      act(w);
      expect(p.line).not.toBeNull();
      p.line!.misses = 3;
      p.line!.wait = 1;
      seen.add((until(w, 'found') as { id: string }).id);
    }
    return seen;
  };
  const kinds = (water: string, when?: string) => FISH_IDS.filter((id) => FISH[id].water === water && FISH[id].when === when);
  expect([...catches('pond', 12 * HOUR)].sort()).toEqual(kinds('pond').sort());
  expect([...catches('sea', 12 * HOUR)].sort()).toEqual([...kinds('sea'), ...kinds('sea', 'day')].sort());
  expect([...catches('sea', 23 * HOUR)].sort()).toEqual([...kinds('sea'), ...kinds('sea', 'night')].sort());
  expect([FISH_IDS.length, SHELL_IDS.length, kinds('pond').length, kinds('sea', 'day').length, kinds('sea', 'night').length]).toEqual([16, 6, 3, 3, 3]);
});

test('pressing in time gives golden fish more often than waiting for the hook', () => {
  const golden = (timed: boolean) => {
    const { w, p } = angler();
    w.found = [...FIND_IDS];
    let count = 0;
    for (let i = 0; i < 600; i++) {
      act(w);
      Object.assign(p.line!, { wait: 1, misses: timed ? 0 : 3 });
      const [event] = timed ? (step(w, []), act(w)) : step(w, []);
      if ((event as { golden: boolean }).golden) count++;
    }
    return count;
  };
  const [waited, timed] = [golden(false), golden(true)];
  expect(waited).toBeGreaterThan(5);
  expect(timed).toBeGreaterThan(waited * 1.7);
});

test('six finds and 400 coins: the curator moves in and the museum opens', () => {
  const { w, p } = village();
  mine(w).coins = 400;
  w.deeds.finds = 5;
  const buy = () => payFor(w, 'museum').length;
  expect(buy()).toBe(0);
  w.deeds.finds = 6;
  expect(buy()).toBe(1);
  expect(toMorning(w)).toContainEqual({ type: 'villagerArrived', id: 'curator' });
  expect(toMorning(w).some((e) => e.type === 'villagerArrived')).toBe(false);
  w.villagers = w.villagers.filter((v) => v.id === 'curator');
  Object.assign(w.villagers[0]!, { x: 0, z: 14 });
  Object.assign(p, { x: PLACES.museum.x, z: PLACES.museum.z + 0.8, facing: Math.PI, held: 'carrot' });
  expect(act(w)).toContainEqual({ type: 'wentIn', slot: 0 });
  Object.assign(p, { x: MUSEUM_DESK.x, z: MUSEUM_DESK.z + 1.2 });
  expect(act(w)).toContainEqual({ type: 'openMenu', slot: 0, menu: 'museum' });
});

test('one of each kind goes to the museum, with presents on the way to all of them', () => {
  const { w } = village();
  const give = (id: (typeof FIND_IDS)[number]) => step(w, [{ type: 'donate', slot: 0, id }]);
  w.found = [...FIND_IDS];
  expect(give('conch'), 'no museum yet').toEqual([]);
  w.villagers.push({ ...w.villagers[0]!, id: 'curator' });
  w.found = [];
  expect(give('conch'), 'not found yet').toEqual([]);
  w.found = [...FIND_IDS];
  const events = FIND_IDS.flatMap((id) => [...give(id), ...give(id)]);
  expect(events.filter((e) => e.type === 'donated')).toHaveLength(FIND_IDS.length);
  expect(events.filter((e) => e.type === 'gift' || e.type === 'giftPiece')).toEqual([
    { type: 'gift', hat: 'sailorHat' }, { type: 'giftPiece', kind: 'sandcastle' }, { type: 'gift', hat: 'fishHat' }, { type: 'giftPiece', kind: 'goldenFish' }, { type: 'gift', hat: 'ladybirdHat' }, { type: 'giftPiece', kind: 'dinoStatue' }, { type: 'gift', hat: 'gemCrown' }, { type: 'gift', hat: 'penguinHat' }, { type: 'gift', hat: 'parrotHat' },
  ]);
  expect(MUSEUM_PRESENTS.map((p) => p.count)).toEqual([4, 8, 12, 18, 24, 32, 40, 48, 56]);
  expect([w.given.length, mine(w).decoBox.sandcastle, mine(w).decoBox.goldenFish]).toEqual([FIND_IDS.length, 1, 1]);
});

test('the curator brings a shell in the morning', () => {
  const { w } = village();
  w.villagers.push({ ...w.villagers[0]!, id: 'curator' });
  w.friends.curator.points = 16;
  const events = toMorning(w);
  expect(events).toContainEqual({ type: 'friendsHelped', helps: [w.found[0]] });
  expect(SHELL_IDS).toContain(w.found[0]);
  expect(w.deeds.finds).toBe(1);
});

test('older villages open with an empty beach, finds are kept, and nonsense is refused', () => {
  const old: any = JSON.parse(JSON.stringify(createWorld(1)));
  for (const key of ['shells', 'found', 'given']) delete old[key];
  delete old.deeds.finds;
  delete old.friends.curator;
  for (const id of FIND_IDS) delete mine(old).basket[id];
  for (const kind of ['sandcastle', 'goldenFish'] as const) delete (mine(old) as any).decoBox[kind];
  expect(readSave(file(old)).world).toEqual(createWorld(1));
  const { w } = village();
  toMorning(w);
  Object.assign(w, { found: ['crab', 'conch'], given: ['crab'] });
  w.deeds.finds = 2;
  const { world } = readSave(file(w));
  expect([world.shells, world.found, world.given, world.deeds.finds]).toEqual([w.shells, ['crab', 'conch'], ['crab'], 2]);
  w.given = ['squid'];
  expect(() => readSave(file(w)), 'given but never found').toThrow();
});

test('two wild children at the beach break nothing', { timeout: 60_000 }, () => {
  for (let seed = 1; seed <= 4; seed++) {
    const { w } = village();
    w.rng = seed;
    mine(w).decoBox.bench = mine(w).decoBox.bush = 20;
    mine(w).fencePieces = 20;
    const dice = createWorld(seed + 40);
    const roll = (n: number) => Math.floor(nextRandom(dice) * n);
    const heading = [0, 0];
    for (const p of w.players) Object.assign(p, BEACH_ENTRANCE);
    toMorning(w);
    for (let i = 0; i < 20_000; i++) {
      const commands: Command[] = [];
      for (const slot of [0, 1] as Slot[]) {
        if (roll(40) === 0) heading[slot] = nextRandom(dice) * 7;
        if (roll(80) < 60 && !(w.players[slot]!.line && roll(100))) commands.push({ type: 'move', slot, x: Math.sin(heading[slot]!), z: Math.cos(heading[slot]!) });
        const all: Command[] = [{ type: 'do', slot }, { type: 'do', slot }, { type: 'cycle', slot, dir: 1 }, { type: 'hop', slot }, { type: 'chooseDeco', slot, kind: roll(2) ? 'bench' : 'bush' }, { type: 'donate', slot, id: FIND_IDS[roll(18)]! }];
        if (roll(12) === 0) commands.push(all[roll(all.length)]!);
        if (roll(1500) === 0) Object.assign(w.players[slot]!, BEACH_ENTRANCE, { seat: null });
        else if (roll(1500) === 0) Object.assign(w.players[slot]!, { x: (JETTY.x0 + JETTY.x1) / 2, z: JETTY.z0 + 0.5, facing: Math.PI, held: 'rod', seat: null, deco: null });
      }
      step(w, commands);
      for (const p of w.players) if (!p.seat && isBeach(p.x) && !free(w, p.x, p.z, 0.39)) throw new Error(`stuck at ${p.x}, ${p.z}`);
      if (Object.values(mine(w).basket).some((b) => b.normal < 0 || b.golden < 0)) throw new Error('less than nothing');
      if (i % 4000 === 0) expect(readSave(file(w)).world.found).toEqual(w.found);
    }
    expect(w.found.length).toBeGreaterThan(1);
    expect(w.deeds.finds).toBe(w.found.length);
  }
  expect(DAY).toBe(12_000);
});
