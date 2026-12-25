import { OWN_COLORS } from '../data/avatars';
import { PLACES } from '../data/layout';
import type { Pack, PaidSeed, Player, Slot, World } from './types';
import { newPack } from './world';

/** What a player has with them. It belongs to the character, whoever plays it. */
export const packOf = (world: World, { avatarId }: Pick<Player, 'avatarId'>): Pack => (world.packs[avatarId] ??= newPack());

/** What the player on this side of the screen has; the chest when nobody plays there. */
export const packAt = (world: World, slot: Slot): Pack => {
  const player = world.players.find((p) => p.slot === slot);
  return player ? packOf(world, player) : world.chest;
};

/** Those of everybody who plays now, for what they earn together. */
export const playingPacks = (world: World): Pack[] => (world.players.length > 0 ? world.players.map((player) => packOf(world, player)) : [world.chest]);

/** Every place where things can be. */
export const allPacks = (world: World): Pack[] => [...Object.values(world.packs), world.chest];

/** Marks something new as belonging to whoever has this pack. */
export function ownerOf(world: World, pack: Pack): { by?: string } {
  const by = Object.keys(world.packs).find((id) => world.packs[id] === pack);
  return by === undefined ? {} : { by };
}

/** The colour of whoever something belongs to, if it is somebody's. */
export function ownColor(world: World, by: string | undefined): string | undefined {
  const owner = by === undefined ? undefined : world.avatars.find((avatar) => avatar.id === by);
  return owner && OWN_COLORS[owner.color % OWN_COLORS.length];
}

/** Where something goes back to: its owner, or this pack when it is nobody's. */
export const ownerPack = (world: World, { by }: { by?: string }, otherwise: Pack): Pack => (by !== undefined && world.packs[by]) || otherwise;

// --- Moving things between packs -------------------------------------------

const LOOSE = ['coins', 'sprinklers', 'bigSprinklers', 'fencePieces'] as const;
const KINDS = ['seeds', 'flowerSeeds', 'picked', 'decoBox', 'basket'] as const;
type Kind = (typeof KINDS)[number];
/** Such as `coins`, `seeds.pumpkin` or `basket.carrot`. */
export type StockKey = (typeof LOOSE)[number] | `${Kind}.${string}`;

const isLoose = (key: StockKey): key is (typeof LOOSE)[number] => LOOSE.some((loose) => loose === key);
const split = (key: StockKey) => key.split('.') as [Kind, string];
const table = (pack: Pack, kind: Kind) => pack[kind] as Record<string, number | { normal: number; golden: number }>;

export function countIn(pack: Pack, key: StockKey): number {
  if (isLoose(key)) return pack[key];
  const [kind, id] = split(key);
  if (!KINDS.includes(kind) || !Object.hasOwn(pack[kind], id)) return 0;
  const found = table(pack, kind)[id]!;
  return typeof found === 'number' ? found : found.normal + found.golden;
}

/** Everything there is, coins first. */
export function stockList(pack: Pack): { key: StockKey; count: number }[] {
  const keys: StockKey[] = [...LOOSE, ...KINDS.flatMap((kind) => Object.keys(pack[kind]).map((id) => `${kind}.${id}` as const))];
  return keys.map((key) => ({ key, count: countIn(pack, key) })).filter(({ count }) => count > 0);
}

/** Moves as many as there are, golden ones last. Returns how many. */
export function moveStock(from: Pack, to: Pack, key: StockKey, amount: number): number {
  const count = Math.min(Math.max(0, Math.floor(amount)), countIn(from, key));
  if (!(count > 0) || from === to) return 0;
  if (isLoose(key)) {
    from[key] -= count;
    to[key] += count;
    return count;
  }
  const [kind, id] = split(key);
  if (kind === 'basket') {
    const [mine, theirs] = [table(from, kind)[id], table(to, kind)[id]] as { normal: number; golden: number }[];
    const normal = Math.min(count, mine!.normal);
    mine!.normal -= normal;
    theirs!.normal += normal;
    mine!.golden -= count - normal;
    theirs!.golden += count - normal;
    return count;
  }
  if (kind === 'seeds') {
    // What was bought at half price stays that, wherever it goes. Dear ones go first.
    const seed = id as PaidSeed;
    const cheap = Math.min(from.cheap[seed] ?? 0, from.seeds[seed]);
    const moved = Math.max(0, count - (from.seeds[seed] - cheap));
    if (moved > 0) {
      from.cheap[seed] = cheap - moved;
      to.cheap[seed] = Math.min(to.cheap[seed] ?? 0, to.seeds[seed]) + moved;
    }
  }
  (table(from, kind)[id] as number) -= count;
  (table(to, kind)[id] as number) += count;
  return count;
}

export const CHEST_REACH = 2.6;
export const GIVE_REACH = 3;
export type Holder = 'me' | 'chest' | 'friend';

const nearChest = ({ x, z }: Player): boolean => Math.hypot(x - PLACES.chest.x, z - PLACES.chest.z) < CHEST_REACH;
/** The other child, when close enough to hand something over. */
export const friendNear = (world: World, player: Player): Player | undefined =>
  world.players.find((other) => other !== player && !other.sledge && Math.hypot(other.x - player.x, other.z - player.z) < GIVE_REACH);

/** Puts something in the chest, takes it out, or gives it to the other child. Nobody takes from a friend. */
export function transfer(world: World, player: Player, from: Holder, to: Holder, key: StockKey, amount: number): number {
  if (from === 'friend' || (from === 'chest') === (to === 'chest')) {
    const friend = from === 'me' && to === 'friend' ? friendNear(world, player) : undefined;
    return friend ? moveStock(packOf(world, player), packOf(world, friend), key, amount) : 0;
  }
  if (!nearChest(player)) return 0;
  const mine = packOf(world, player);
  return from === 'chest' ? moveStock(world.chest, mine, key, amount) : moveStock(mine, world.chest, key, amount);
}

/** Empties the chest: for one child, or fairly between everybody who plays. Returns how much there was. */
export function emptyChest(world: World, player: Player, fairly: boolean): number {
  if (!nearChest(player)) return 0;
  const packs = fairly ? playingPacks(world) : [packOf(world, player)];
  let turn = 0;
  let total = 0;
  for (const { key, count } of stockList(world.chest)) {
    total += count;
    for (const pack of packs) moveStock(world.chest, pack, key, Math.floor(count / packs.length));
    // What cannot be shared goes round.
    for (let left = count % packs.length; left > 0; left--) moveStock(world.chest, packs[turn++ % packs.length]!, key, 1);
  }
  return total;
}
