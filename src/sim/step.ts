import { buy, sellBack, sellBasket, sellOne, type ShopItem } from './economy';
import { growTiles, harvest, plant, water } from './farming';
import { buyIdea } from './ideas';
import { cycleHeld, dropMissingItems, HOP_TICKS, join, playerAt, saveAvatar, walk } from './players';
import { findTarget, type Target } from './targeting';
import { advanceClock, stepsUntilMorning } from './time';
import type { Avatar, CropId, GiftHat, IdeaId, Player, Slot, World } from './types';
import { type Hint, hintFor, moveVillagers, welcomeNewcomer } from './villagers';

export type Command =
  | { type: 'join'; slot: Slot; avatar: Avatar }
  | { type: 'leave'; slot: Slot }
  | { type: 'move'; slot: Slot; x: number; z: number }
  | { type: 'do' | 'hop'; slot: Slot }
  | { type: 'cycle'; slot: Slot; dir: -1 | 1 }
  | { type: 'buy' | 'sellBack'; slot: Slot; item: ShopItem }
  | { type: 'sell'; slot: Slot; crop: CropId | 'all' }
  | { type: 'buyIdea'; slot: Slot; id: IdeaId }
  | { type: 'saveAvatar'; slot: Slot; avatar: Avatar };

export type GameEvent =
  | { type: 'planted' | 'watered'; slot: Slot; tiles: number[] }
  | { type: 'harvested'; slot: Slot; tile: number; crop: CropId; golden: boolean }
  | { type: 'sold'; slot: Slot; coins: number }
  | { type: 'bought' | 'soldBack'; slot: Slot; item: ShopItem }
  | { type: 'ideaBought'; slot: Slot; id: IdeaId }
  | { type: 'sprinklerPlaced' | 'sprinklerPicked'; slot: Slot; tile: number }
  | { type: 'openMenu'; slot: Slot; menu: 'sell' | 'shop' | 'ideas' | 'wardrobe' }
  | { type: 'greeted'; slot: Slot; villager: string; hint: Hint }
  | { type: 'waved' | 'hopped' | 'wentToBed'; slot: Slot }
  | { type: 'morning' }
  | { type: 'gift'; hat: GiftHat }
  | { type: 'villagerArrived'; id: string };

/** Hands over a special hat, once. */
function gift(world: World, hat: GiftHat): GameEvent[] {
  if (world.gifts.includes(hat)) return [];
  world.gifts.push(hat);
  return [{ type: 'gift', hat }];
}

/** The target tile and, with the right idea, the ones beside it in the same row. */
function row(world: World, index: number, wide: boolean): number[] {
  if (!wide) return [index];
  const { gx, gz } = world.tiles[index]!;
  return world.tiles.flatMap((t, i) => (t.gz === gz && Math.abs(t.gx - gx) <= 1 ? [i] : []));
}

function workTile(world: World, player: Player, target: Extract<Target, { kind: 'tile' }>): GameEvent[] {
  const { slot } = player;
  const { index: tile, action } = target;
  switch (action) {
    case 'plant': {
      if (player.held === 'sprinkler') return [];
      const crop = player.held;
      // The tile in front goes first, so a last seed lands where the child is looking.
      const order = [tile, ...row(world, tile, world.ideas.includes('seedBag')).filter((i) => i !== tile)];
      const tiles = order.filter((i) => plant(world, i, crop)).sort((a, b) => a - b);
      return [{ type: 'planted', slot, tiles }];
    }
    case 'water': {
      const tiles = row(world, tile, world.ideas.includes('bigCan')).filter((i) => water(world, i));
      return [{ type: 'watered', slot, tiles }];
    }
    case 'harvest': {
      const result = harvest(world, tile);
      if (!result) return [];
      return [{ type: 'harvested', slot, tile, ...result }, ...(result.golden ? gift(world, 'goldenCrown') : [])];
    }
    case 'placeSprinkler':
      world.sprinklers--;
      world.tiles[tile]!.sprinkler = true;
      if (world.arrival === 'none') world.arrival = 'pending';
      return [{ type: 'sprinklerPlaced', slot, tile }, ...gift(world, 'sprinklerCap')];
    case 'pickSprinkler':
      world.sprinklers++;
      world.tiles[tile]!.sprinkler = false;
      return [{ type: 'sprinklerPicked', slot, tile }];
  }
}

function act(world: World, player: Player): GameEvent[] {
  const { slot } = player;
  const target = findTarget(world, slot);
  if (!target) return [{ type: 'waved', slot }];
  switch (target.kind) {
    case 'tile':
      return workTile(world, player, target);
    case 'crate':
      return [{ type: 'openMenu', slot, menu: 'sell' }];
    case 'shop':
      return [{ type: 'openMenu', slot, menu: 'shop' }];
    case 'ideaTree':
      return [{ type: 'openMenu', slot, menu: 'ideas' }];
    case 'wardrobe':
      return [{ type: 'openMenu', slot, menu: 'wardrobe' }];
    case 'bed':
      player.inBed = true;
      return [{ type: 'wentToBed', slot }];
    case 'villager':
      return [{ type: 'greeted', slot, villager: target.id, hint: hintFor(world) }];
  }
}

function run(world: World, command: Command): GameEvent[] {
  const { slot } = command;
  if (command.type === 'join') {
    join(world, slot, command.avatar);
    return [];
  }
  const player = playerAt(world, slot);
  if (!player) return [];
  switch (command.type) {
    case 'leave':
      world.players = world.players.filter((p) => p !== player);
      return [];
    case 'move':
      walk(player, command.x, command.z);
      return [];
    case 'do':
      return act(world, player);
    case 'hop':
      if (player.hopTicks > 0) return [];
      player.hopTicks = HOP_TICKS;
      return [{ type: 'hopped', slot }];
    case 'cycle':
      cycleHeld(world, player, command.dir);
      return [];
    case 'buy':
      return buy(world, command.item) ? [{ type: 'bought', slot, item: command.item }] : [];
    case 'sellBack':
      return sellBack(world, command.item) ? [{ type: 'soldBack', slot, item: command.item }] : [];
    case 'sell': {
      const coins = command.crop === 'all' ? sellBasket(world) : sellOne(world, command.crop);
      return coins > 0 ? [{ type: 'sold', slot, coins }] : [];
    }
    case 'buyIdea':
      return buyIdea(world, command.id) ? [{ type: 'ideaBought', slot, id: command.id }] : [];
    case 'saveAvatar':
      saveAvatar(world, command.avatar);
      return [];
  }
}

/** One step of time. */
function tick(world: World): GameEvent[] {
  growTiles(world);
  moveVillagers(world);
  if (!advanceClock(world).morning) return [];
  const events: GameEvent[] = [{ type: 'morning' }];
  if (world.arrival === 'pending') {
    world.arrival = 'done';
    welcomeNewcomer(world);
    events.push({ type: 'villagerArrived', id: 'newcomer' }, ...gift(world, 'partyHat'));
  }
  return events;
}

/** Runs the commands in order, then one step of time, or a whole night when everyone is in bed. */
export function step(world: World, commands: Command[]): GameEvent[] {
  for (const player of world.players) player.moving = false;
  const events: GameEvent[] = [];
  for (const command of commands) {
    events.push(...run(world, command));
    dropMissingItems(world);
  }
  for (const player of world.players) if (player.hopTicks > 0) player.hopTicks--;
  const asleep = world.players.length > 0 && world.players.every((p) => p.inBed);
  const steps = asleep ? stepsUntilMorning(world) : 1;
  for (let i = 0; i < steps; i++) events.push(...tick(world));
  if (asleep) for (const player of world.players) player.inBed = false;
  return events;
}
