import { expect, test } from 'vitest';
import { DECORATIONS, HOME_SHOP } from '../data/decorations';
import { DOORMAT, FLOORS, ROOMS, WALLPAPERS } from '../data/house';
import { PLACES } from '../data/layout';
import { readSave } from '../save/format';
import { canDecorate, fits, seatPlace } from './decorations';
import { free, isIndoors, move, roomOpen } from './house';
import { nextRandom } from './rng';
import { type Command, step } from './step';
import { findTarget } from './targeting';
import { packOf } from './packs';
import { mine, payFor, testAvatar } from './testing';
import { DAY, MORNING } from './time';
import type { DecoKind, Decoration, Slot, World } from './types';
import { welcome } from './villagers';
import { createWorld } from './world';

const file = (world: World) => ({ format: 'village-game', version: 2, savedAt: 1, picture: '', world });
function village() {
  const w = createWorld(1);
  step(w, [{ type: 'join', slot: 0, avatar: testAvatar('a') }, { type: 'join', slot: 1, avatar: testAvatar('b') }]);
  return { w, p: w.players[0]!, q: w.players[1]! };
}
const act = (w: World, slot: Slot = 0) => step(w, [{ type: 'do', slot }]);
const enter = (w: World, slot: Slot = 0) => {
  Object.assign(w.players[slot]!, { x: PLACES.homeDoor.x, z: PLACES.homeDoor.z + 0.9, facing: Math.PI, held: 'carrot' });
  return act(w, slot);
};
const put = (w: World, kind: DecoKind, gx: number, gz: number, turn = 0): Decoration => {
  const d: Decoration = { id: w.decorations.length + 1, kind, gx, gz, turn, color: 0 };
  w.decorations.push(d);
  return d;
};
const hold = (w: World, kind: DecoKind) => {
  mine(w).decoBox[kind]++;
  Object.assign(w.players[0]!, { held: 'decoBox', deco: kind });
};

test('do at the door goes in, do on the doormat goes out, and pressing twice does not bounce', () => {
  const { w, p, q } = village();
  expect(enter(w)).toContainEqual({ type: 'wentIn', slot: 0 });
  expect(isIndoors(p.x)).toBe(true);
  expect(isIndoors(q.x), 'the other child stays outside').toBe(false);
  expect(act(w).some((e) => e.type === 'wentOut')).toBe(false);
  Object.assign(p, { x: DOORMAT.x, z: DOORMAT.z - 0.7, facing: 0 });
  expect(findTarget(w, 0)).toEqual({ kind: 'doormat' });
  expect(act(w)).toContainEqual({ type: 'wentOut', slot: 0 });
  expect(isIndoors(p.x)).toBe(false);
  expect(act(w).some((e) => e.type === 'wentIn')).toBe(false);
});

test('an animal that follows comes along, and can stay inside', () => {
  const { w, p } = village();
  w.animals = [{ id: 1, kind: 'bunny', name: 'Pip', color: 0, x: -10, z: -4, facing: 0, goalX: 0, goalZ: 0, waitTicks: 0, follow: 0, petted: true, fed: 0, days: 0 }];
  enter(w);
  for (let i = 0; i < 40; i++) step(w, []);
  const pet = w.animals[0]!;
  expect(isIndoors(pet.x)).toBe(true);
  pet.follow = null;
  pet.goalX = pet.x;
  pet.goalZ = pet.z;
  Object.assign(p, { x: 0, z: -4 });
  for (let i = 0; i < DAY; i++) {
    step(w, []);
    if (!free(w, pet.x, pet.z, 0.25)) throw new Error(`in the wall at ${pet.x}, ${pet.z}`);
  }
  expect(isIndoors(readSave(file(w)).world.animals[0]!.x)).toBe(true);
});

test('walls hold, bedrooms are closed until their idea is bought, and then you can walk through', () => {
  const { w } = village();
  const walk = (dir: number) => {
    let at = { x: 100, z: 1 };
    for (let i = 0; i < 100; i++) at = move(w, at.x, at.z, dir * 0.2, 0, 0.4);
    return at.x;
  };
  expect(walk(-1)).toBeGreaterThan(ROOMS[0]!.x0);
  expect(walk(1)).toBeLessThan(ROOMS[0]!.x1);
  w.ideas.push('leftRoom');
  expect(walk(-1)).toBeLessThan(ROOMS[1]!.x0 + 0.7);
  expect(walk(1)).toBeLessThan(ROOMS[0]!.x1);
  w.ideas.push('rightRoom');
  expect(walk(1)).toBeGreaterThan(ROOMS[2]!.x1 - 0.7);
});

test('bed, wardrobe and a catalogue in every room can be used', () => {
  const { w, p, q } = village();
  w.ideas.push('leftRoom', 'rightRoom');
  const at = (place: { x: number; z: number }, dz = 1) => Object.assign(p, { x: place.x, z: place.z + dz, facing: Math.PI, held: 'carrot' });
  at(PLACES.wardrobe);
  expect(free(w, p.x, p.z, 0.4)).toBe(true);
  expect(act(w)).toContainEqual({ type: 'openMenu', slot: 0, menu: 'wardrobe' });
  ROOMS.forEach((room, i) => {
    at(room.catalog);
    expect(free(w, p.x, p.z, 0.4)).toBe(true);
    expect(act(w)).toContainEqual({ type: 'openMenu', slot: 0, menu: 'catalog', room: i });
  });
  at(PLACES.bed, 1.5);
  expect(act(w)).toContainEqual({ type: 'wentToBed', slot: 0 });
  expect(p.bedAt).toMatchObject({ z: PLACES.bed.z });
  const { day } = w;
  put(w, 'cosyBed', 92, 0);
  Object.assign(q, { x: 92, z: 1.6, facing: Math.PI, held: 'carrot' });
  expect(findTarget(w, 1)).toEqual({ kind: 'deco', id: 1, action: 'sleep' });
  act(w, 1);
  expect([w.day, w.clock]).toEqual([day + (w.day - day), MORNING]);
  expect([p.inBed, q.inBed]).toEqual([false, false]);
});

test('furniture fits inside and outside; pictures need the back wall; rugs go under things', () => {
  const { w, p } = village();
  enter(w);
  for (const kind of HOME_SHOP) {
    const wall = DECORATIONS[kind].layer === 'wall';
    expect(fits(w, kind, -2, 19, 0), `${kind} on the lawn`).toBe(!wall);
    expect(fits(w, kind, 102, wall ? -2 : 1, 0), `${kind} inside`).toBe(true);
  }
  expect(fits(w, 'snowman', 102, 1, 0), 'a snowman in the living room').toBe(true);
  expect(fits(w, 'painting', 100, 1, 0)).toBe(false);
  expect(fits(w, 'sofa', 95, 1, 0), 'closed room').toBe(false);
  expect(fits(w, 'table', DOORMAT.x, 3, 0), 'on the doormat').toBe(false);
  expect(fits(w, 'chair', PLACES.bed.x | 0, -1, 0), 'in the bed').toBe(false);
  Object.assign(p, { x: 100, z: -0.4, facing: Math.PI });
  hold(w, 'painting');
  expect(act(w)).toContainEqual({ type: 'decoPlaced', slot: 0, deco: 1, kind: 'painting', x: 100, z: -2 });
  hold(w, 'sofa');
  expect(act(w), 'a sofa below it').toContainEqual(expect.objectContaining({ type: 'decoPlaced', kind: 'sofa' }));
  hold(w, 'roundRug');
  Object.assign(p, { x: 102, z: 2.2 });
  act(w);
  expect(w.decorations.map((d) => d.kind)).toContain('roundRug');
  hold(w, 'chair');
  act(w);
  expect(w.decorations.map((d) => d.kind), 'a chair on the rug').toContain('chair');
  expect(canDecorate(w, 'longRug', 102, 1, 0), 'one rug at a time').toBe(false);
  Object.assign(p, { deco: null });
  expect(findTarget(w, 0)).toMatchObject({ kind: 'deco', action: 'card', id: w.decorations.find((d) => d.kind === 'chair')!.id });
});

test('lamps and music switch on and off, the piano plays, teddy gets a hug', () => {
  const { w, p } = village();
  enter(w);
  const stand = (d: Decoration) => Object.assign(p, { x: d.gx, z: d.gz + 1.1, facing: Math.PI, held: 'carrot', deco: null });
  const lamp = put(w, 'floorLamp', 100, 0);
  stand(lamp);
  expect(act(w)).toContainEqual({ type: 'switched', slot: 0, deco: 1, kind: 'floorLamp', on: false });
  expect(lamp.off).toBe(true);
  expect(readSave(file(w)).world.decorations).toEqual(w.decorations);
  expect(act(w)).toContainEqual({ type: 'switched', slot: 0, deco: 1, kind: 'floorLamp', on: true });
  stand(put(w, 'piano', 102, 0));
  expect(act(w)).toContainEqual(expect.objectContaining({ type: 'played', slot: 0 }));
  stand(put(w, 'teddy', 98, 1));
  expect(act(w)).toContainEqual(expect.objectContaining({ type: 'hugged', slot: 0 }));
  stand(put(w, 'sofa', 102, 2));
  p.z = 3.05;
  act(w);
  expect(p.seat).not.toBeNull();
});

test('wallpaper and floors: pay once, swap for free, each room its own', () => {
  const { w } = village();
  mine(w).coins = WALLPAPERS[2]!.price;
  const change = (room: number, part: 'wall' | 'floor', style: number) => step(w, [{ type: 'restyle', slot: 0, room, part, style }]);
  expect(change(0, 'wall', 2)).toContainEqual({ type: 'restyled', slot: 0, room: 0, part: 'wall', bought: true });
  expect([mine(w).coins, w.home.rooms[0]!.wall, w.home.rooms[1]!.wall]).toEqual([0, 2, 0]);
  expect(change(0, 'wall', 3), 'too expensive').toEqual([]);
  expect(change(1, 'wall', 2), 'no such room yet').toEqual([]);
  change(0, 'wall', 0);
  w.ideas.push('leftRoom');
  expect(change(1, 'wall', 2)).toContainEqual({ type: 'restyled', slot: 0, room: 1, part: 'wall', bought: false });
  expect(change(0, 'floor', FLOORS.length)).toEqual([]);
  expect(readSave(file(w)).world.home).toEqual(w.home);
  w.home.rooms[0]!.floor = 5;
  expect(() => readSave(file(w)), 'a floor that is not owned').toThrow();
});

test('cosiness hearts open the bedrooms', () => {
  const { w } = village();
  w.ideas.push('sunflower', 'bigField');
  mine(w).coins = 800;
  w.deeds.cosy = 7;
  const buy = (id: 'leftRoom' | 'rightRoom') => payFor(w, id).length > 0;
  expect(buy('leftRoom')).toBe(false);
  w.deeds.cosy = 8;
  expect([buy('leftRoom'), roomOpen(w, 1), roomOpen(w, 2)]).toEqual([true, true, false]);
  w.deeds.cosy = 16;
  expect([buy('rightRoom'), roomOpen(w, 2), mine(w).coins]).toEqual([true, true, 50]);
});

test('good friends drop by, sit down, and leave again', () => {
  const { w, p } = village();
  w.players = [p];
  enter(w);
  Object.assign(p, { x: 103, z: 2 });
  const sofa = put(w, 'sofa', 100, -1);
  const visit = () => {
    let [came, sat] = [0, 0];
    for (let i = 0; i < DAY; i++) {
      step(w, []);
      const guests = w.villagers.filter((v) => isIndoors(v.x));
      expect(guests.length).toBeLessThan(2);
      if (guests.length) came++;
      const at = guests[0]?.seat && seatPlace(w, guests[0].seat);
      if (at && guests[0]!.x === at.x && guests[0]!.seat!.id === sofa.id) sat++;
    }
    return [came, sat];
  };
  expect(visit(), 'nobody knows us yet').toEqual([0, 0]);
  w.friends.gardener.points = 24;
  const [came, sat] = visit();
  expect(sat).toBeGreaterThan(200);
  expect(came).toBeLessThan(DAY);
  for (let i = 0; i < DAY && !w.villagers.some((v) => v.guest); i++) step(w, []);
  const saved = readSave(file(w)).world.villagers;
  expect(saved.every((v) => !isIndoors(v.x) && !v.guest)).toBe(true);
  Object.assign(p, { x: 0, z: 0 });
  step(w, []);
  expect(w.villagers.some((v) => isIndoors(v.x)), 'nobody waits in an empty house').toBe(false);
});

test('a picture can be taken from where it was hung, also above the bed and right up against the wall', () => {
  const { w, p } = village();
  enter(w);
  for (const [x, gx] of [[96.2, 96], [100, 100]] as const) {
    hold(w, 'painting');
    Object.assign(p, { x, z: 0.5, facing: Math.PI });
    expect(act(w)).toContainEqual(expect.objectContaining({ type: 'decoPlaced', x: gx }));
    p.deco = null;
    expect(findTarget(w, 0)).toMatchObject({ kind: 'deco', action: 'card' });
  }
  Object.assign(p, { x: 100, z: -2.1 });
  expect(findTarget(w, 0)).toMatchObject({ kind: 'deco', action: 'card' });
});

test('things on the other side of a wall are out of reach, except through the doorway', () => {
  const { w, p } = village();
  w.ideas.push('leftRoom');
  put(w, 'teddy', 95, -1);
  put(w, 'teddy', 95, 1);
  Object.assign(p, { x: 96, z: 3, facing: -Math.PI / 2, held: 'carrot' });
  expect(findTarget(w, 0)).toBeNull();
  Object.assign(p, { z: 1 });
  expect(findTarget(w, 0)).toMatchObject({ kind: 'deco', id: 2 });
  w.decorations = [put(w, 'teddy', 95, 3)];
  Object.assign(p, { x: 95.95, z: 3, held: 'decoBox', deco: null });
  expect(findTarget(w, 0)).toEqual({ kind: 'decoBox' });
});

test('when a bed is taken away, whoever slept in it stands up', () => {
  const { w, p } = village();
  const bed = put(w, 'cosyBed', 100, 0);
  Object.assign(p, { x: 100, z: 1.6, facing: Math.PI, held: 'carrot' });
  act(w);
  expect(p.inBed).toBe(true);
  step(w, []);
  expect(p.inBed).toBe(true);
  step(w, [{ type: 'takeDeco', slot: 1, deco: bed.id }]);
  expect(p.inBed).toBe(false);
});

test('visitors come out of the door, are not invited in full view, and finish a visit before a party', () => {
  const { w, p } = village();
  w.friends.gardener.points = 24;
  const gardener = w.villagers.find((v) => v.id === 'gardener')!;
  Object.assign(p, { x: 100, z: 1 });
  Object.assign(gardener, { x: 100, z: 0, guest: 500 });
  welcome(w, 'newcomer');
  expect(isIndoors(gardener.x), 'still visiting').toBe(true);
  Object.assign(p, { x: 0, z: 14 });
  step(w, []);
  expect(Math.hypot(gardener.x - PLACES.homeDoor.x, gardener.z - PLACES.homeDoor.z)).toBeLessThan(2);

  const second = village();
  second.w.friends.gardener.points = 24;
  const other = second.w.villagers.find((v) => v.id === 'gardener')!;
  Object.assign(second.p, { x: 100, z: 1 });
  Object.assign(second.q, { x: 0, z: 17 });
  for (let i = 0; i < DAY; i++) {
    Object.assign(other, { x: 0, z: 0, waitTicks: 99 });
    step(second.w, []);
    expect(other.guest).toBe(0);
  }
});

test('older villages get a house, and hearts they already had count', () => {
  const old = JSON.parse(JSON.stringify(createWorld(1)));
  delete old.home;
  delete old.deeds.cosy;
  for (const kind of HOME_SHOP) delete mine(old).decoBox[kind];
  for (const v of old.villagers) delete v.guest;
  expect(readSave(file(old)).world).toEqual(createWorld(1));
  old.cosy = ['bush', 'bench'];
  delete old.deeds.cosy;
  expect(readSave(file(old)).world.deeds.cosy).toBe(2);
});

test('two wild decorators in the house break nothing', { timeout: 60_000 }, () => {
  for (let seed = 1; seed <= 4; seed++) {
    const w = createWorld(seed);
    const dice = createWorld(seed + 77);
    const roll = (n: number) => Math.floor(nextRandom(dice) * n);
    step(w, [{ type: 'join', slot: 0, avatar: testAvatar('a') }, { type: 'join', slot: 1, avatar: testAvatar('b') }]);
    w.ideas.push('leftRoom');
    for (const player of w.players) packOf(w, player).coins = 5000;
    w.friends.child.points = 40;
    const heading = [0, 0];
    for (let i = 0; i < 12_000; i++) {
      const commands: Command[] = [];
      for (const slot of [0, 1] as Slot[]) {
        if (roll(30) === 0) heading[slot] = nextRandom(dice) * 7;
        if (roll(3)) commands.push({ type: 'move', slot, x: Math.sin(heading[slot]!), z: Math.cos(heading[slot]!) });
        const kind = HOME_SHOP[roll(HOME_SHOP.length)]!;
        const all: Command[] = [
          { type: 'do', slot }, { type: 'do', slot }, { type: 'chooseDeco', slot, kind }, { type: 'buyDeco', slot, kind }, { type: 'returnDeco', slot, kind }, { type: 'takeDeco', slot, deco: roll(30) },
          { type: 'restyle', slot, room: roll(3), part: roll(2) ? 'wall' : 'floor', style: roll(9) }, { type: 'cycle', slot, dir: 1 }, { type: 'hop', slot },
        ];
        if (roll(4) === 0) commands.push(all[roll(all.length)]!);
        if (roll(900) === 0) Object.assign(w.players[slot]!, { x: 100, z: 1, seat: null });
      }
      step(w, commands);
      for (const p of w.players) if (isIndoors(p.x) && !p.seat && !free(w, p.x, p.z, 0.39)) throw new Error(`in a wall at ${p.x}, ${p.z}`);
      if (w.players.some((player) => packOf(w, player).coins < 0 || Object.values(packOf(w, player).decoBox).some((n) => n < 0))) throw new Error('less than nothing');
      if (i % 3000 === 0) {
        const { world } = readSave(file(w));
        expect([world.decorations, world.home]).toEqual([w.decorations, w.home]);
      }
    }
    expect(w.decorations.some((d) => isIndoors(d.gx))).toBe(true);
  }
});
