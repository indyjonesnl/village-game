import { BASIC_FLOWERS, BOUQUET_SIZE, FLOWER_IDS, FLOWER_PRICE, FLOWERS, MAX_FLOWERS, MIXES, MIXING, RAINBOW_FROM } from '../data/flowers';
import { flowerShopOpen } from './economy';
import { fenceAt } from './fences';
import { covers, flowerAt, isGrass } from './ground';
import { HELP_COINS } from './farming';
import { growerAt } from './farms';
import { allPacks, ownerPack, packOf } from './packs';
import { regionOf } from './regions';
import { nextRandom } from './rng';
import type { BouquetId, Flower, FlowerId, Pack, Player, World } from './types';

export { flowerShopOpen } from './economy';

interface Cell {
  gx: number;
  gz: number;
}

/** Whether a flower can stand here: free grass in the village or on a farm. */
export const canPlantFlower = (world: World, gx: number, gz: number): boolean =>
  world.flowers.length < MAX_FLOWERS &&
  ['village', 'farms'].includes(regionOf(gx)) &&
  isGrass(gx, gz) &&
  !flowerAt(world, gx, gz) &&
  !fenceAt(world, gx, gz) &&
  !world.decorations.some((deco) => covers(deco, gx, gz, 0.3));

const seedling = (kind: FlowerId, { gx, gz }: Cell, { by }: { by?: string }): Flower => ({ kind, gx, gz, bloom: false, wet: false, tries: 0, ...(by === undefined ? {} : { by }) });

export function plantFlower(world: World, pack: Pack, kind: FlowerId, cell: Cell): boolean {
  if (pack.flowerSeeds[kind] < 1 || !canPlantFlower(world, cell.gx, cell.gz)) return false;
  pack.flowerSeeds[kind]--;
  world.flowers.push(seedling(kind, cell, growerAt(world, cell.gx, pack)));
  return true;
}

/** Out of the ground and into the hand, to stand somewhere else. What bloomed on it is picked. */
export function takeFlower(world: World, player: Player, flower: Flower): void {
  world.flowers = world.flowers.filter((f) => f !== flower);
  const mine = packOf(world, player);
  const pack = ownerPack(world, flower, mine);
  pack.flowerSeeds[flower.kind]++;
  if (flower.bloom) pack.picked[flower.kind]++;
  if (pack === mine) player.held = flower.kind;
}

/** Picks a bloom for whoever planted it; a helper gets a few coins. */
export function pickFlower(world: World, pack: Pack, flower: Flower): void {
  const owner = ownerPack(world, flower, pack);
  flower.bloom = false;
  owner.picked[flower.kind]++;
  if (owner !== pack) pack.coins += HELP_COINS;
}

const touching = (a: Cell, b: Cell): boolean => Math.max(Math.abs(a.gx - b.gx), Math.abs(a.gz - b.gz)) <= 1;

/** Waters a flower, and with the big can those around it. Returns the ones that were thirsty. */
export function waterFlowers(world: World, flower: Flower): Flower[] {
  const wide = world.ideas.includes('bigCan');
  const thirsty = world.flowers.filter((f) => !f.wet && (f === flower || (wide && touching(f, flower))));
  for (const f of thirsty) f.wet = true;
  world.deeds.water += thirsty.length;
  return thirsty;
}

// --- Mixing colours --------------------------------------------------------

const around = ({ gx, gz }: Cell): Cell[] => [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((z) => ({ gx: gx + x, gz: gz + z })));

/** Tries to grow a new colour in one of these places; parents that were let down before become surer. */
function sprout(world: World, kind: FlowerId, parents: Flower[], cells: Cell[]): Flower | null {
  if (cells.length === 0) return null;
  const sure = parents.some((p) => p.tries >= MIXING.patience);
  const lucky = nextRandom(world) < (parents.every((p) => p.wet) ? MIXING.wet : MIXING.dry);
  if (!sure && !lucky) {
    for (const parent of parents) parent.tries++;
    return null;
  }
  const flower = seedling(kind, cells[Math.floor(nextRandom(world) * cells.length)]!, parents[0]!);
  world.flowers.push(flower);
  return flower;
}

function mix(world: World): Flower[] {
  const old = [...world.flowers];
  const born: (Flower | null)[] = [];
  const free = (cell: Cell) => canPlantFlower(world, cell.gx, cell.gz);
  // A pair rests while it has its colour beside it, so a garden never fills itself.
  const has = (kind: FlowerId, cells: Cell[]) => world.flowers.some((f) => f.kind === kind && cells.some((cell) => touching(f, cell)));
  for (const { from: [one, two], to } of MIXES)
    for (const a of old) {
      if (a.kind !== one) continue;
      for (const b of old) {
        if (b.kind !== two || !touching(a, b) || has(to, [a, b])) continue;
        const beside = [...around(a), ...around(b)].filter(free);
        const both = beside.filter((cell) => touching(cell, a) && touching(cell, b));
        born.push(sprout(world, to, [a, b], both.length > 0 ? both : beside));
      }
    }
  const [first, ...others] = RAINBOW_FROM;
  for (const a of old) {
    if (a.kind !== first) continue;
    for (const cell of around(a)) {
      const parents = [a, ...others.flatMap((kind) => old.find((f) => f.kind === kind && touching(f, cell)) ?? [])];
      if (parents.length === RAINBOW_FROM.length && free(cell) && !has('rainbowFlower', [cell])) born.push(sprout(world, 'rainbowFlower', parents, [cell]));
    }
  }
  return born.filter((flower) => flower !== null);
}

/** A new day: colours mix, and everything that was planted or picked is in bloom again. */
export function flowersMorning(world: World): Flower[] {
  const born = mix(world);
  for (const flower of world.flowers) {
    flower.bloom = true;
    flower.wet = false;
  }
  return born;
}

// --- The flower shop -------------------------------------------------------

export function buyFlower(world: World, player: Player, kind: FlowerId): boolean {
  const pack = packOf(world, player);
  if (!flowerShopOpen(world) || !BASIC_FLOWERS.includes(kind) || pack.coins < FLOWER_PRICE) return false;
  pack.coins -= FLOWER_PRICE;
  pack.flowerSeeds[kind]++;
  player.held = kind;
  return true;
}

export function returnFlower(pack: Pack, kind: FlowerId): boolean {
  if (!BASIC_FLOWERS.includes(kind) || pack.flowerSeeds[kind] < 1) return false;
  pack.flowerSeeds[kind]--;
  pack.coins += FLOWER_PRICE;
  return true;
}

/** Sells one flower of a kind, or all of them. Returns the coins earned. */
export function sellFlowers(pack: Pack, kind: FlowerId | 'all'): number {
  let earned = 0;
  for (const id of FLOWER_IDS) {
    const count = kind === 'all' ? pack.picked[id] : kind === id ? Math.min(1, pack.picked[id]) : 0;
    pack.picked[id] -= count;
    earned += count * FLOWERS[id].sellPrice;
  }
  pack.coins += earned;
  return earned;
}

/** The plainest flowers that make this bouquet, or null when there are too few. A simple one is not worth a rainbow flower. */
export function bouquetFlowers(pack: Pack, id: BouquetId): FlowerId[] | null {
  const most = (kind: FlowerId) => (id === 'fineBouquet' ? 1 : kind === 'rainbowFlower' ? 0 : BOUQUET_SIZE);
  const flowers = FLOWER_IDS.flatMap((kind) => Array.from({ length: Math.min(most(kind), pack.picked[kind]) }, () => kind));
  return flowers.length < BOUQUET_SIZE ? null : flowers.slice(0, BOUQUET_SIZE);
}

export function tieBouquet(world: World, pack: Pack, id: BouquetId): boolean {
  const flowers = flowerShopOpen(world) ? bouquetFlowers(pack, id) : null;
  if (!flowers) return false;
  for (const kind of flowers) pack.picked[kind]--;
  pack.basket[id].normal++;
  return true;
}

/** Whether the children have this colour, or could simply buy it. */
export const knowsFlower = (world: World, kind: FlowerId): boolean => BASIC_FLOWERS.includes(kind) || allPacks(world).some((pack) => pack.picked[kind] + pack.flowerSeeds[kind] > 0) || world.flowers.some((f) => f.kind === kind);
