import { DECORATIONS } from '../data/decorations';
import { BEACH_GATE } from '../data/beach';
import { FOREST_GATE, LOG_TREES } from '../data/forest';
import { CABLE_BASE, CARTS, CAVE_EXIT, CAVE_MOUTH, MOUNTAIN_GATE, ORES } from '../data/mountains';
import { BEACH_BOAT, CHESTS, ISLAND_GATE, ISLAND_PALMS, LIGHT } from '../data/island';
import { SLEDGE_STAND, SNOW_GATE } from '../data/snow';
import type { WildKind } from '../data/wild';
import { CROP_IDS } from '../data/crops';
import { PARCELS, STAGE } from '../data/festivals';
import { FLOWER_IDS } from '../data/flowers';
import { FARM_BOARD, FARM_EXIT, plotX } from '../data/farms';
import { DOORMAT, dwellingAt, dwellingX, ROOMS } from '../data/house';
import { ANIMAL_STORE, PLACES, type Point, tileCenter } from '../data/layout';
import { beachOpen, museumOpen, waterAhead } from './beach';
import { anythingToSell, bakeryOpen, storeOpen } from './economy';
import { canWater, isRipe } from './farming';
import { canDecorate, decoAhead, decoSpot, freeSeat, layerOf } from './decorations';
import { farmDoor, ownPlot, plotAt } from './farms';
import { canFence, cellAhead, fenceAt } from './fences';
import { hasParcel } from './festivals';
import { forestOpen } from './forest';
import { canPlantFlower, flowerShopOpen } from './flowers';
import { flowerAt } from './ground';
import { firstRoom, roomOpen, wallBetween } from './house';
import { islandOpen } from './island';
import { cartRuns, hallOpen, mountainOpen } from './mountains';
import { packOf } from './packs';
import { playerAt } from './players';
import { festivalOf } from './seasons';
import { regionOf } from './regions';
import { schoolOpen } from './school';
import { LESSONS } from '../data/school';
import { BAKE_IDS } from '../data/bakery';
import { BAKE_TABLES, BARGAIN_STAND, COUNTERS, DONATION_BOX, INTERIOR_IDS, INTERIORS, type InteriorId, LESSON_SPOTS, MUSEUM_DESK, SCHOOL_DESK, STANDS } from '../data/interiors';
import { snowOpen } from './snow';
import { workshopOpen } from './workshop';
import type { DecoKind, FindId, FriendId, LessonId, Player, Slot, World } from './types';

export type TileAction = 'plant' | 'water' | 'harvest' | 'placeSprinkler' | 'pickSprinkler';
export type Target =
  | { kind: 'tile'; index: number; action: TileAction }
  | { kind: 'crate' | 'shop' | 'animalStore' | 'decoCart' | 'bakery' | 'museum' | 'flowerShop' | 'school' | 'workshop' | 'ideaTree' | 'bed' | 'wardrobe' | 'homeDoor' | 'doormat' | 'chest' | 'farmBoard' }
  | { kind: 'farmDoor'; farm: number }
  | { kind: 'catalog'; room: number }
  /** The way into the museum or the school, and out again. */
  | { kind: 'enter' | 'exit'; place: InteriorId }
  /** A place in the museum: something to give, or something to look at. */
  | { kind: 'stand'; id: FindId }
  | { kind: 'donationBox' | 'bargain' }
  /** A table in the bakery, for whoever has something to eat. */
  | { kind: 'table'; index: number }
  | { kind: 'lesson'; game: LessonId }
  | { kind: 'gate'; to: 'beach' | 'forest' | 'mountains' | 'cave' | 'snow' | 'island' | 'farms' | 'village' }
  | { kind: 'sledge' }
  /** What stands on the crossing during a festival, and this child's own parcel. */
  | { kind: 'stage' | 'parcel' }
  | { kind: 'wild'; id: WildKind }
  /** A rock that still glitters, and the mine cart in a hall. */
  | { kind: 'rock'; index: number }
  | { kind: 'mineCart'; hall: number }
  /** A clam or chest with something in it, and a palm with fruit. */
  | { kind: 'clam' | 'palm'; index: number }
  /** A tree with a log in it, and an insect for whoever holds the net. */
  | { kind: 'tree'; index: number }
  | { kind: 'insect'; id: number }
  /** Water ahead of someone with a rod, and a line that is already in it. */
  | { kind: 'water'; x: number; z: number }
  | { kind: 'line'; x: number; z: number; bites: boolean }
  | { kind: 'deco'; id: number; action: 'card' | 'sit' | 'use' | 'sleep' }
  | { kind: 'placeDeco'; deco: DecoKind; gx: number; gz: number; turn: number }
  | { kind: 'decoBox' }
  | { kind: 'fence'; gx: number; gz: number; action: 'place' | 'pick' }
  | { kind: 'flower'; gx: number; gz: number; action: 'plant' | 'take' | 'pick' | 'water' }
  | { kind: 'animal'; id: number; action: 'pet' | 'card' | 'stay' }
  | { kind: 'villager'; id: FriendId }
  /** The other child, to give something to. */
  | { kind: 'child'; slot: Slot }
  | null;

const REACH = 1.8;
const HALF_ANGLE = (75 * Math.PI) / 180;
/** Things this close count as in front, whichever way the player looks. */
const UNDERFOOT = 0.6;
/** Whether a building can be entered yet. */
const OPEN: Record<InteriorId, (world: World) => boolean> = { museum: museumOpen, school: schoolOpen, shop: () => true, bakery: bakeryOpen, flowerShop: flowerShopOpen, workshop: workshopOpen };
const TRUNK = 0.8;
/** Followers walk behind, so they may be called from any side. */
const FOLLOWER_REACH = 3.2;

function tileAction(world: World, player: Player, index: number): TileAction | null {
  const tile = world.tiles[index]!;
  if (tile.sprinkler) return 'pickSprinkler';
  if (!tile.crop) return player.held === 'sprinkler' || player.held === 'bigSprinkler' ? 'placeSprinkler' : CROP_IDS.some((id) => id === player.held) ? 'plant' : null;
  if (isRipe(tile.crop)) return 'harvest';
  return canWater(world, index) ? 'water' : null;
}

/** Lower is better; null is out of reach. Straight ahead beats slightly nearer to the side. */
function score(player: Player, point: Point, size: number): number | null {
  const dx = point.x - player.x;
  const dz = point.z - player.z;
  const distance = Math.max(0, Math.hypot(dx, dz) - size);
  if (distance > REACH) return null;
  if (Math.hypot(dx, dz) < UNDERFOOT) return distance;
  const turn = Math.atan2(dx, dz) - player.facing;
  const angle = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
  return angle > HALF_ANGLE ? null : distance + angle * 0.5;
}

const facesFriend = (player: Player, other: Player): boolean => {
  const [dx, dz] = [other.x - player.x, other.z - player.z];
  const distance = Math.hypot(dx, dz);
  return distance > 0.2 && distance < 1.5 && (dx * Math.sin(player.facing) + dz * Math.cos(player.facing)) / distance > 0.85;
};

/** What Do would act on. Things without a useful action are skipped. */
export function findTarget(world: World, slot: Slot): Target {
  const player = playerAt(world, slot);
  if (!player || player.seat || player.sledge) return null;
  const pack = packOf(world, player);
  if (player.line) return { kind: 'line', x: player.line.x, z: player.line.z, bites: player.line.bite > 0 };
  let best: Target = null;
  let bestScore = Infinity;
  const consider = (target: Target, point: Point, penalty = 0, size = 0) => {
    const value = wallBetween(player, point) ? null : score(player, point, size);
    if (value === null || value + penalty >= bestScore) return;
    best = target;
    bestScore = value + penalty;
  };
  if (festivalOf(world)) consider({ kind: 'stage' }, STAGE, 0, STAGE.r);
  if (hasParcel(world, player)) consider({ kind: 'parcel' }, PARCELS[slot], -0.3);
  if (anythingToSell(pack)) consider({ kind: 'crate' }, PLACES.crate);
  if (storeOpen(world)) consider({ kind: 'animalStore' }, { x: Math.max(ANIMAL_STORE.x - 2, Math.min(player.x, ANIMAL_STORE.x + 2)), z: PLACES.animalStore.z });
  for (const place of INTERIOR_IDS) if (OPEN[place](world)) consider({ kind: 'enter', place }, PLACES[place]);
  const region = regionOf(player.x);
  if (region === 'shop' || region === 'bakery' || region === 'flowerShop' || region === 'workshop') {
    const { x, z, w } = COUNTERS[region];
    consider({ kind: 'exit', place: region }, INTERIORS[region].mat);
    consider({ kind: region }, { x: Math.max(x - w / 2, Math.min(player.x, x + w / 2)), z });
    if (region === 'shop' && world.bargain.item) consider({ kind: 'bargain' }, BARGAIN_STAND);
    if (region === 'bakery' && BAKE_IDS.some((id) => pack.basket[id].normal > 0)) BAKE_TABLES.forEach((table, index) => consider({ kind: 'table', index }, table, 0, 0.3));
  }
  if (region === 'museum') {
    consider({ kind: 'exit', place: 'museum' }, INTERIORS.museum.mat);
    consider({ kind: 'museum' }, MUSEUM_DESK, 0, 0.6);
    if (world.donations > 0) consider({ kind: 'donationBox' }, DONATION_BOX);
    // What can be given comes before what is there to look at.
    for (const { id, x, z } of STANDS) if (world.found.includes(id)) consider({ kind: 'stand', id }, { x, z }, world.given.includes(id) ? 0.3 : 0);
  }
  if (region === 'school') {
    consider({ kind: 'exit', place: 'school' }, INTERIORS.school.mat);
    consider({ kind: 'school' }, SCHOOL_DESK);
    for (const game of LESSONS) consider({ kind: 'lesson', game }, LESSON_SPOTS[game], 0, 0.3);
  }
  if (beachOpen(world)) {
    consider({ kind: 'gate', to: 'beach' }, PLACES.beachGate);
    consider({ kind: 'gate', to: 'village' }, BEACH_GATE);
  }
  if (forestOpen(world)) {
    consider({ kind: 'gate', to: 'forest' }, PLACES.forestGate);
    consider({ kind: 'gate', to: 'village' }, FOREST_GATE);
  }
  if (mountainOpen(world)) {
    consider({ kind: 'gate', to: 'mountains' }, PLACES.mountainGate);
    consider({ kind: 'gate', to: 'village' }, MOUNTAIN_GATE);
    consider({ kind: 'gate', to: 'cave' }, CAVE_MOUTH);
    consider({ kind: 'gate', to: 'mountains' }, CAVE_EXIT);
  }
  if (snowOpen(world)) {
    consider({ kind: 'gate', to: 'snow' }, CABLE_BASE);
    consider({ kind: 'gate', to: 'mountains' }, SNOW_GATE);
    consider({ kind: 'sledge' }, SLEDGE_STAND);
  }
  if (islandOpen(world)) {
    // Beside the jetty, so whoever walks along it may look any way. With a rod in hand it has to be straight ahead.
    consider({ kind: 'gate', to: 'island' }, player.held === 'rod' ? BEACH_BOAT : { x: BEACH_BOAT.x - 1.2, z: Math.max(BEACH_BOAT.z - 1.2, Math.min(player.z, BEACH_BOAT.z + 1.2)) });
    consider({ kind: 'gate', to: 'beach' }, ISLAND_GATE);
    consider({ kind: 'gate', to: 'island' }, LIGHT);
  }
  world.chests.forEach((full, index) => full && consider({ kind: 'clam', index }, CHESTS[index]!, 0, 0.5));
  world.palms.forEach((shakes, index) => shakes > 0 && consider({ kind: 'palm', index }, ISLAND_PALMS[index]!, 0, 0.4));
  for (const wild of world.wild) consider({ kind: 'wild', id: wild.kind }, wild);
  if (cartRuns(world)) CARTS.forEach((cart, hall) => hallOpen(world, hall) && consider({ kind: 'mineCart', hall }, cart, 0, 0.3));
  world.rocks.forEach((taps, index) => taps > 0 && consider({ kind: 'rock', index }, ORES[index]!, 0, 0.5));
  // Measured from the bark, not from the middle of the thick trunk.
  consider({ kind: 'ideaTree' }, PLACES.ideaTree, 0, TRUNK);
  // Every house has the same places inside.
  const house = dwellingX(dwellingAt(player.x));
  for (const kind of ['decoCart', 'chest', 'bed', 'wardrobe', 'homeDoor'] as const) if (kind !== 'bed' || !player.woke) consider({ kind }, kind === 'bed' || kind === 'wardrobe' ? { x: house + PLACES[kind].x, z: PLACES[kind].z } : PLACES[kind]);
  consider({ kind: 'doormat' }, { x: house + DOORMAT.x, z: DOORMAT.z });
  ROOMS.forEach(({ catalog }, i) => {
    const room = firstRoom(player.x) + i;
    if (roomOpen(world, room)) consider({ kind: 'catalog', room }, { x: house + catalog.x, z: catalog.z });
  });
  consider({ kind: 'gate', to: 'farms' }, PLACES.farmGate);
  if (region === 'farms') {
    const plot = plotAt(player.x)!;
    consider({ kind: 'gate', to: 'village' }, { x: plotX(plot) + FARM_EXIT.x, z: FARM_EXIT.z });
    if (world.farms[plot]) consider({ kind: 'farmDoor', farm: plot }, farmDoor(plot));
    if (plot === ownPlot(world, player.avatarId)) consider({ kind: 'farmBoard' }, { x: plotX(plot) + FARM_BOARD.x, z: FARM_BOARD.z });
  }
  // The net is for insects first; whatever else is near can wait.
  if (player.held === 'net') {
    for (const insect of world.insects) consider({ kind: 'insect', id: insect.id }, insect, -1);
    if ((best as Target)?.kind === 'insect') return best;
  }
  world.logs.forEach((knocks, index) => knocks > 0 && consider({ kind: 'tree', index }, LOG_TREES[index]!, 0, 0.5));
  const follower = player.busy > 0 ? undefined : world.animals.find((a) => a.follow === slot && Math.hypot(a.x - player.x, a.z - player.z) < FOLLOWER_REACH);
  if (player.held === 'rod' && !best) {
    const water = waterAhead(player);
    if (water) return { kind: 'water', ...water };
  }
  if (player.held === 'fence' && !best) {
    // Building comes before gardening and petting, but a friend can always be told to stay.
    if (follower) return { kind: 'animal', id: follower.id, action: 'stay' };
    const cell = cellAhead(player);
    if (fenceAt(world, cell.gx, cell.gz)) return { kind: 'fence', ...cell, action: 'pick' };
    if (pack.fencePieces > 0 && canFence(world, cell.gx, cell.gz)) return { kind: 'fence', ...cell, action: 'place' };
  }
  const gardening = FLOWER_IDS.some((id) => id === player.held);
  if ((gardening || player.held === 'trowel') && !best) {
    if (follower) return { kind: 'animal', id: follower.id, action: 'stay' };
    const cell = cellAhead(player);
    if (gardening && canPlantFlower(world, cell.gx, cell.gz)) return { kind: 'flower', ...cell, action: 'plant' };
    if (!gardening && flowerAt(world, cell.gx, cell.gz)) return { kind: 'flower', ...cell, action: 'take' };
  }
  if (player.held === 'decoBox' && !best) {
    if (follower) return { kind: 'animal', id: follower.id, action: 'stay' };
    const piece = decoAhead(world, player);
    const spot = player.deco && decoSpot(player, player.deco);
    const place: Target = player.deco && spot && canDecorate(world, player.deco, spot.gx, spot.gz, spot.turn) ? { kind: 'placeDeco', deco: player.deco, ...spot } : null;
    // A chair goes on the rug and a sofa below the painting, instead of opening their cards.
    if (piece && !(place && layerOf(piece.kind) !== layerOf(place.deco))) return { kind: 'deco', id: piece.id, action: 'card' };
    if (place) return place;
  }
  world.tiles.forEach((tile, index) => {
    const action = tileAction(world, player, index);
    // Picking up a sprinkler comes last, so busy button pressing does not undo it.
    if (action) consider({ kind: 'tile', index, action }, tileCenter(tile), action === 'pickSprinkler' ? REACH * 2 : 0);
  });
  for (const villager of world.villagers) consider({ kind: 'villager', id: villager.id }, villager, 0.5);
  for (const a of world.animals) if (a.follow === null) consider({ kind: 'animal', id: a.id, action: a.petted ? 'card' : 'pet' }, a, 0.3);
  for (const { gx, gz, bloom, wet } of world.flowers) if (bloom || !wet) consider({ kind: 'flower', gx, gz, action: bloom ? 'pick' : 'water' }, { x: gx, z: gz }, 0.3);
  for (const d of world.decorations) {
    const { seats, use } = DECORATIONS[d.kind];
    const action = use ? (use === 'sleep' ? 'sleep' : 'use') : seats && freeSeat(world, d, player) ? 'sit' : null;
    if (action && !(action === 'sleep' && player.woke)) consider({ kind: 'deco', id: d.id, action }, { x: d.gx, z: d.gz }, 0.3, 0.3);
  }
  if (!best && follower) return { kind: 'animal', id: follower.id, action: 'stay' };
  // Only when looking straight at each other's face, so playing side by side never opens a menu.
  const friend = best ? undefined : world.players.find((other) => other !== player && !other.sledge && facesFriend(player, other));
  if (friend) return { kind: 'child', slot: friend.slot };
  // The box opens only where there is nothing else to do.
  return best ?? (player.held === 'decoBox' ? { kind: 'decoBox' } : null);
}
