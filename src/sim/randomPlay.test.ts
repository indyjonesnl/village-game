import { BAKE_TABLES, COUNTERS } from '../data/interiors';
import { expect, test } from 'vitest';
import { LOG_TREES } from '../data/forest';
import { ORES } from '../data/mountains';
import { IDEAS } from '../data/ideas';
import { PLACES, tileCenter } from '../data/layout';
import { GARDEN_SHOP } from '../data/decorations';
import { CROP_IDS } from '../data/crops';
import { readSave } from '../save/format';
import { shopItems } from './economy';
import { plant } from './farming';
import { canBuyIdea } from './ideas';
import { nextRandom } from './rng';
import { type Command, step } from './step';
import { mine, payFor, testAvatar } from './testing';
import type { Slot, World } from './types';
import { createWorld } from './world';

function check(w: World, planted: number, harvested: number) {
  const counts = [mine(w).coins, mine(w).sprinklers, ...Object.values(mine(w).seeds), ...CROP_IDS.flatMap((id) => [mine(w).basket[id].normal, mine(w).basket[id].golden])];
  if (counts.some((n) => n < 0 || !Number.isInteger(n))) throw new Error(`bad count at tick ${w.tick}: ${counts}`);
  const standing = w.tiles.filter((t) => t.crop).length;
  if (planted !== harvested + standing) throw new Error(`lost a crop at tick ${w.tick}: ${planted} != ${harvested} + ${standing}`);
  if (w.tiles.some((t) => t.crop && t.sprinkler)) throw new Error('crop under a sprinkler');
}

test('two wild players can never break or lose anything', { timeout: 120_000 }, () => {
  let ideas = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const w = createWorld(seed);
    const dice = createWorld(seed + 1000);
    const pick = <T>(list: readonly T[]): T => list[Math.floor(nextRandom(dice) * list.length)]!;
    const heading = [0, 0];
    let planted = 0;
    let harvested = 0;
    step(w, [{ type: 'join', slot: 0, avatar: testAvatar('a') }, { type: 'join', slot: 1, avatar: testAvatar('b') }]);
    for (let i = 0; i < 50_000; i++) {
      const commands: Command[] = [];
      for (const slot of [0, 1] as Slot[]) {
        const roll = nextRandom(dice);
        if (roll < 0.002) Object.assign(w.players[slot]!, pick([PLACES.crate, PLACES.shop, tileCenter(pick(w.tiles))]), { z: w.players[slot]!.z });
        // And now and then to a counter, or to a table to eat something.
        if (roll > 0.998) Object.assign(w.players[slot]!, pick([COUNTERS.shop, COUNTERS.bakery, BAKE_TABLES[0]!, PLACES.shop].map(({ x, z }) => ({ x, z: z + 0.9 }))));
        if (roll < 0.03) heading[slot] = nextRandom(dice) * 7;
        if (roll < 0.01) Object.assign(w.players[slot]!, tileCenter(pick(w.tiles)));
        if (roll < 0.5) commands.push({ type: 'move', slot, x: Math.sin(heading[slot]!), z: Math.cos(heading[slot]!) });
        else if (roll < 0.9) commands.push({ type: 'do', slot });
        else if (roll < 0.93) commands.push({ type: 'cycle', slot, dir: 1 });
        else if (roll < 0.94) commands.push({ type: 'buy', slot, item: pick(['sunflower', 'strawberry', 'tomato', 'pumpkin', 'watermelon', 'sprinkler'] as const) });
        else if (roll < 0.945) commands.push({ type: 'sellBack', slot, item: pick(['sunflower', 'strawberry', 'tomato', 'pumpkin', 'watermelon', 'sprinkler'] as const) });
        else if (roll < 0.948) commands.push({ type: 'sell', slot, crop: pick([...CROP_IDS, 'all'] as const) });
        else if (roll < 0.949) commands.push({ type: 'treat', slot, id: pick(['bread', 'pizza'] as const) });
        else if (roll < 0.95) commands.push({ type: 'payIdea', slot, id: pick(IDEAS).id });
        else commands.push({ type: 'hop', slot });
      }
      for (const e of step(w, commands)) {
        if (e.type === 'planted') planted += e.tiles.length;
        if (e.type === 'harvested') harvested++;
      }
      check(w, planted, harvested);
      if (i % 5000 === 0) {
        expect(() => readSave({ format: 'village-game', version: 2, savedAt: i, picture: '', world: w })).not.toThrow();
        const copy = structuredClone(w);
        const empty = copy.tiles.findIndex((t) => !t.crop && !t.sprinkler);
        if (empty >= 0) expect(plant(copy, mine(copy), empty, 'carrot')).toBe(true);
      }
    }
    expect(harvested).toBeGreaterThan(10);
    ideas += w.ideas.length;
  }
  expect(ideas).toBeGreaterThan(20);
});

test('patient play reaches every idea and the newcomer', { timeout: 30_000 }, () => {
  const w = createWorld(1);
  step(w, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  const p = w.players[0]!;
  const doAt = (x: number, z: number, facing = 0) => {
    Object.assign(p, { x, z, facing });
    return step(w, [{ type: 'do', slot: 0 }]);
  };
  let sprinklerTick = 0;
  for (let round = 0; round < 400 && (w.ideas.length < IDEAS.length || w.arrival !== 'done'); round++) {
    for (const idea of IDEAS) if (canBuyIdea(w, mine(w), idea.id)) payFor(w, idea.id);
    if (w.ideas.includes('sprinkler') && !sprinklerTick) sprinklerTick = w.tick;
    if (shopItems(w).includes('strawberry') && w.deeds.harvestStrawberry < 5) step(w, [{ type: 'buy', slot: 0, item: 'strawberry' }]);
    if (shopItems(w).includes('pumpkin') && w.deeds.harvestPumpkin < 5) step(w, [{ type: 'buy', slot: 0, item: 'pumpkin' }]);
    for (let i = 0; i < w.tiles.length; i++) {
      const { x, z } = tileCenter(w.tiles[i]!);
      p.held = mine(w).sprinklers ? 'sprinkler' : mine(w).seeds.pumpkin ? 'pumpkin' : mine(w).seeds.strawberry ? 'strawberry' : 'carrot';
      if (!w.tiles[i]!.sprinkler) for (let n = 0; n < 3; n++) doAt(x, z);
    }
    const piece = GARDEN_SHOP[w.cosy.length];
    if (piece && mine(w).coins >= 200) {
      step(w, [{ type: 'buyDeco', slot: 0, kind: piece }]);
      doAt(-2, 19);
      w.decorations = [];
      p.held = 'carrot';
    }
    for (const { x, z } of [...w.shells]) doAt(x, z);
    for (const insect of [...w.insects]) {
      insect.misses = 3;
      p.held = 'net';
      doAt(insect.x, insect.z);
    }
    LOG_TREES.forEach(({ x, z }, i) => { for (let n = w.logs[i]!; n > 0; n--) doAt(x, z + 1.3, Math.PI); });
    ORES.forEach(({ x, z }, i) => { for (let n = w.rocks[i]!; n > 0; n--) doAt(x, z + 1.6, Math.PI); });
    for (const v of [...w.villagers]) doAt(v.x, v.z + 1, Math.PI);
    doAt(PLACES.crate.x, PLACES.crate.z + 1.2, Math.PI);
    step(w, [{ type: 'sell', slot: 0, crop: 'all' }]);
    for (let i = 0; i < 1000; i++) step(w, []);
  }
  expect(w.ideas).toHaveLength(IDEAS.length);
  expect(w.arrival).toBe('done');
  // An efficient player needs roughly 5 to 25 minutes (1200 steps each) for the sprinkler.
  expect(sprinklerTick).toBeGreaterThan(5 * 1200);
  expect(sprinklerTick).toBeLessThan(25 * 1200);
});
