import { CROP_IDS } from '../data/crops';
import { DECO_COLORS, SHOP_DECOS } from '../data/decorations';
import { ALL_EGGS_COINS, EGG_COINS, EGG_HINT_HOUR, EGGS, FESTIVALS, GATHERING, ORNAMENT_PLACES, ORNAMENTS, SOUP_COINS, STAGE, TOGETHER } from '../data/festivals';
import { BOUND, CROSSING, OBSTACLES, type Point, SPOTS } from '../data/layout';
import { fenceAt } from './fences';
import { covers, flowerAt, isGrass } from './ground';
import { packOf, playingPacks } from './packs';
import { nextRandom } from './rng';
import { festivalOf } from './seasons';
import { EVENING, HOUR, MORNING } from './time';
import type { CropId, DecoKind, GiftHat, Pack, Player, Slot, World } from './types';
import { newParty } from './world';

export type Thanks = { hat?: GiftHat; piece?: DecoKind } | undefined;

const anyDecoration = (world: World): DecoKind => SHOP_DECOS[Math.floor(nextRandom(world) * SHOP_DECOS.length)]!;

/** Where the camera cannot see an egg. */
const behindBuilding = (x: number, z: number): boolean => OBSTACLES.some((o) => o.kind === 'box' && Math.abs(x - o.x) < o.w / 2 + 0.5 && z < o.z && o.z - o.d / 2 - z < 2.2);

/** Scatters eggs over the grass, far enough apart; on the paths when the grass is full. */
function hideEggs(world: World): void {
  const { eggs } = world.party;
  const hide = (x: number, z: number, apart: number) => {
    if ([STAGE, ...eggs].every((other) => Math.hypot(other.x - x, other.z - z) >= apart)) eggs.push({ x, z, color: eggs.length % DECO_COLORS.length });
  };
  const anywhere = () => Math.floor(nextRandom(world) * (2 * BOUND - 3)) - BOUND + 2;
  for (let tries = 0; tries < 900 && eggs.length < EGGS; tries++) {
    const [x, z] = [anywhere(), anywhere()];
    if (!isGrass(x, z) || behindBuilding(x, z) || fenceAt(world, x, z) || flowerAt(world, x, z) || world.decorations.some((d) => covers(d, x, z, 0.4))) continue;
    hide(x, z, tries < 450 ? 7 : 4);
  }
  for (const { x, z } of SPOTS) if (eggs.length < EGGS) hide(x, z, 0.5);
}

/** Opens and closes a festival. Also when a village is opened halfway through its day. Returns whether one starts. */
export function runFestival(world: World): boolean {
  const season = festivalOf(world);
  if ((season !== null) === world.party.started) return false;
  world.party = { ...newParty(), started: season !== null };
  if (season === 'spring') hideEggs(world);
  return season !== null;
}

/** Joining in is enough for a present, once each festival. */
function thank(world: World): Thanks {
  const season = festivalOf(world)!;
  if (world.party.thanked) return undefined;
  world.party.thanked = true;
  const year = world.partied[season]++;
  if (year === 0) return { hat: FESTIVALS[season].hat };
  const piece = year === 1 ? FESTIVALS[season].piece : anyDecoration(world);
  for (const pack of playingPacks(world)) pack.decoBox[piece]++;
  return { piece };
}

/** Eggs that nobody found by noon sparkle. */
export const eggsSparkle = ({ clock }: World): boolean => clock >= EGG_HINT_HOUR * HOUR || clock < MORNING;

export function collectEggs(world: World): (Point & { slot: Slot; found: number; thanks: Thanks })[] {
  const taken: ReturnType<typeof collectEggs> = [];
  world.party.eggs = world.party.eggs.filter(({ x, z }) => {
    const player = world.players.find((p) => Math.hypot(p.x - x, p.z - z) < 0.9);
    if (!player) return true;
    const found = ++world.party.found;
    for (const pack of playingPacks(world)) pack.coins += EGG_COINS + (found === EGGS ? ALL_EGGS_COINS : 0);
    taken.push({ x, z, slot: player.slot, found, thanks: thank(world) });
    return false;
  });
  return taken;
}

/** Whether rockets may go up now. Once they may, they may for the rest of the festival. */
export function lightUp(world: World): boolean {
  const evening = world.clock >= EVENING || world.clock < MORNING;
  world.party.lit ||= evening || world.players.every((p) => Math.hypot(p.x - STAGE.x, p.z - STAGE.z) < TOGETHER);
  return world.party.lit;
}

export function launch(world: World, color: number): { thanks: Thanks } | null {
  if (festivalOf(world) !== 'summer' || !world.party.lit || !DECO_COLORS[color]) return null;
  return { thanks: thank(world) };
}

/** Every kind goes in once. Golden crops are worth too much for soup. */
export function addToSoup(world: World, pack: Pack, crop: CropId): { kinds: number; thanks: Thanks } | null {
  const { soup } = world.party;
  if (festivalOf(world) !== 'autumn' || !CROP_IDS.includes(crop) || soup.includes(crop) || pack.basket[crop].normal === 0) return null;
  pack.basket[crop].normal--;
  soup.push(crop);
  // The soup is for everybody, and so is what it earns.
  for (const each of playingPacks(world)) each.coins += SOUP_COINS;
  return { kinds: soup.length, thanks: thank(world) };
}

/** The villagers have put something in already, so there is a bowl for everybody. */
export const eatSoup = (world: World): { thanks: Thanks } | null => (festivalOf(world) === 'autumn' ? { thanks: thank(world) } : null);

/** In a full tree a new ornament takes the place of the oldest. */
export function hang(world: World, kind: number): { thanks: Thanks } | null {
  if (festivalOf(world) !== 'winter' || !ORNAMENTS[kind]) return null;
  const { party } = world;
  party.hung[party.hangs++ % ORNAMENT_PLACES] = kind;
  return { thanks: thank(world) };
}

export const hasParcel = (world: World, player: Player): boolean => festivalOf(world) === 'winter' && !world.party.opened.includes(player.avatarId);

export function openParcel(world: World, player: Player): { present: DecoKind; thanks: Thanks } | null {
  if (!hasParcel(world, player)) return null;
  world.party.opened.push(player.avatarId);
  const present = anyDecoration(world);
  packOf(world, player).decoBox[present]++;
  return { present, thanks: thank(world) };
}

/** Everybody is at the crossing when the children wake up. */
export function gather(world: World): void {
  world.villagers.forEach((v, i) => {
    const place = GATHERING[i % GATHERING.length]!;
    Object.assign(v, { ...place, spot: CROSSING, facing: Math.atan2(STAGE.x - place.x, STAGE.z - place.z), seat: null, guest: 0, visit: null, waitTicks: 0 });
  });
}
