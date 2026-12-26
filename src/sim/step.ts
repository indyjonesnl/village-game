import { FARM_ENTRANCE, type FarmPart, type PaintPart, plotX } from '../data/farms';
import { dwellingAt, dwellingX } from '../data/house';
import { farmDoor, growFarm, ownPlot, paintFarm, plotAt } from './farms';
import { RAINBOW } from '../data/animals';
import { BEACH_ENTRANCE } from '../data/beach';
import { FOREST_ENTRANCE, LOG_TREES } from '../data/forest';
import { SEASON_DAYS } from '../data/seasons';
import { FRIENDS, isFavourite, MAX_HEARTS, POINTS } from '../data/friends';
import { DECO_COLORS, DECORATIONS } from '../data/decorations';
import { CROP_IDS } from '../data/crops';
import { EGGS, PARCELS } from '../data/festivals';
import { PLACES } from '../data/layout';
import { animalById, animalMorning, buyAnimal, collectGoods, feed, moveAnimals, returnAnimal, stay } from './animals';
import { CABLE_BASE, CAVE_ENTRANCE, CAVE_MOUTH, MOUNTAIN_ENTRANCE, ORES } from '../data/mountains';
import { BEACH_BOAT, CHESTS, ISLAND_ENTRANCE, ISLAND_PALMS, LAGOON_SIDE } from '../data/island';
import { SNOW_ENTRANCE } from '../data/snow';
import { castLine, collectShells, donate, fish, type Found, museumOpen, pull, washShells } from './beach';
import { eatTreat, emptyDonations, fillDonations, goIn, goOut } from './interiors';
import { collectForage, fillInsects, forestMorning, knock, moveInsects, swing } from './forest';
import { collectCorals, dive, islandMorning, openChest, shake } from './island';
import { meetWild, moveWild, wildMorning } from './wild';
import { regionOf } from './regions';
import { bake, bakeryOpen, runOven, somethingReady, takeBakes } from './bakery';
import { buyFlower, flowersMorning, pickFlower, plantFlower, returnFlower, sellFlowers, takeFlower, tieBouquet, waterFlowers } from './flowers';
import { addPoints, friendsMorning, giveGift, grantWish, type Help, helps } from './friends';
import { buy, newBargain, sellBack, sellBasket, sellOne, type ShopItem } from './economy';
import { addToSoup, collectEggs, eatSoup, gather, hang, launch, lightUp, openParcel, runFestival } from './festivals';
import { growTiles, harvest, plant, water } from './farming';
import { buyDeco, decoById, growCosy, placeDeco, returnDeco, seatPlace, sitDown, takeDeco } from './decorations';
import { cellAhead, pickFence, placeFence } from './fences';
import { flowerAt } from './ground';
import { ENTRANCE, restyle } from './house';
import { payIdea } from './ideas';
import { emptyChest, type Holder, ownerOf, ownerPack, packOf, type StockKey, transfer } from './packs';
import { openRocks, rideFrom, rocksMorning, tap } from './mountains';
import { collectCrops, craft } from './workshop';
import { cycleHeld, dropMissingItems, HOP_TICKS, join, playerAt, saveAvatar, walk } from './players';
import { bathe, collectCrystals, glide, pushSnowballs, ride, snowMorning, startRide } from './snow';
import { finishLesson, schoolOpen } from './school';
import { findTarget, type Target } from './targeting';
import { festivalOf, seasonDay, seasonOf } from './seasons';
import { weather } from './weather';
import { advanceClock, EVENING, MORNING, stepsUntilMorning, STEPS_PER_SECOND } from './time';
import type { AnimalKind, Avatar, BakeId, BouquetId, CraftId, CropId, Decoration, DecoKind, FindId, FlowerId, ForageId, FriendId, FruitId, GiftHat, Good, IdeaId, LessonId, PaidSeed, Player, ProductId, SeasonId, Slot, World } from './types';
import { type Hint, hintFor, moveVillagers, receive, welcome } from './villagers';

export type Command =
  | { type: 'join'; slot: Slot; avatar: Avatar }
  | { type: 'leave'; slot: Slot }
  | { type: 'move'; slot: Slot; x: number; z: number }
  | { type: 'do' | 'hop'; slot: Slot }
  | { type: 'cycle'; slot: Slot; dir: -1 | 1 }
  | { type: 'buy' | 'sellBack'; slot: Slot; item: ShopItem }
  | { type: 'sell'; slot: Slot; crop: ProductId | 'all' }
  /** Places a fence ahead while the button stays down; never picks one up. */
  | { type: 'layFence'; slot: Slot }
  | { type: 'buyAnimal'; slot: Slot; kind: AnimalKind }
  | { type: 'buyDeco' | 'returnDeco' | 'chooseDeco'; slot: Slot; kind: DecoKind }
  | { type: 'takeDeco'; slot: Slot; deco: number }
  | { type: 'paintDeco'; slot: Slot; deco: number; color: number }
  | { type: 'come' | 'returnAnimal'; slot: Slot; animal: number }
  | { type: 'feed'; slot: Slot; animal: number; crop: ProductId }
  | { type: 'animalColor'; slot: Slot; animal: number }
  | { type: 'giveGift'; slot: Slot; villager: FriendId; item: ProductId }
  | { type: 'grantWish'; slot: Slot; villager: FriendId }
  | { type: 'bake'; slot: Slot; id: BakeId }
  /** Something to eat at a table in the bakery. */
  | { type: 'treat'; slot: Slot; id: BakeId }
  | { type: 'craft'; slot: Slot; id: CraftId }
  | { type: 'donate'; slot: Slot; id: FindId }
  | { type: 'buyFlower' | 'returnFlower'; slot: Slot; kind: FlowerId }
  | { type: 'sellFlowers'; slot: Slot; kind: FlowerId | 'all' }
  | { type: 'tieBouquet'; slot: Slot; id: BouquetId }
  /** A finished game at school. */
  | { type: 'lesson'; slot: Slot; game: LessonId; mistakes: number }
  /** At a festival. */
  | { type: 'rocket'; slot: Slot; color: number }
  | { type: 'soup'; slot: Slot; crop: CropId }
  | { type: 'eatSoup'; slot: Slot }
  | { type: 'hang'; slot: Slot; kind: number }
  | { type: 'restyle'; slot: Slot; room: number; part: 'wall' | 'floor'; style: number }
  /** On a character's own farm; no colour means their own. */
  | { type: 'growFarm'; slot: Slot; part: FarmPart }
  | { type: 'paintFarm'; slot: Slot; part: PaintPart; color: number | null }
  | { type: 'rename'; slot: Slot; animal: number; name: string }
  /** A handful of coins for the piggy bank of an idea. */
  | { type: 'payIdea'; slot: Slot; id: IdeaId }
  | { type: 'transfer'; slot: Slot; from: Holder; to: Holder; key: StockKey; amount: number }
  | { type: 'emptyChest'; slot: Slot; fairly: boolean }
  | { type: 'saveAvatar'; slot: Slot; avatar: Avatar };

export type GameEvent =
  | { type: 'planted' | 'watered'; slot: Slot; tiles: number[] }
  | { type: 'harvested'; slot: Slot; tile: number; crop: CropId; golden: boolean; extra: boolean; helped?: true }
  | { type: 'sold'; slot: Slot; coins: number }
  | { type: 'bought' | 'soldBack'; slot: Slot; item: ShopItem }
  | { type: 'ideaBought'; slot: Slot; id: IdeaId }
  | { type: 'ideaPaid'; slot: Slot; id: IdeaId; coins: number }
  /** Something went into the chest, out of it, or to the other child. */
  | { type: 'moved'; slot: Slot; from: Holder; to: Holder; key: StockKey; count: number }
  | { type: 'chestEmptied'; slot: Slot; fairly: boolean }
  | { type: 'sprinklerPlaced' | 'sprinklerPicked'; slot: Slot; tile: number }
  | { type: 'openMenu'; slot: Slot; menu: 'sell' | 'shop' | 'animalStore' | 'decoCart' | 'bakery' | 'museum' | 'flowerShop' | 'school' | 'workshop' | 'decoBox' | 'ideas' | 'wardrobe' | 'party' | 'treat' | 'chest' | 'give' | 'farm' }
  | { type: 'openMenu'; slot: Slot; menu: 'deco'; deco: number }
  | { type: 'openMenu'; slot: Slot; menu: 'friend'; villager: FriendId }
  | { type: 'openMenu'; slot: Slot; menu: 'catalog'; room: number }
  | { type: 'openMenu'; slot: Slot; menu: 'lesson'; game: LessonId }
  /** A look at something in the museum, and coins from its visitors. */
  | { type: 'admired'; slot: Slot; id: FindId }
  | { type: 'donations'; slot: Slot; coins: number }
  | { type: 'wentIn' | 'wentOut'; slot: Slot }
  | { type: 'travelled'; slot: Slot; to: 'beach' | 'forest' | 'mountains' | 'cave' | 'snow' | 'island' | 'reef' | 'farms' | 'village' }
  | { type: 'farmGrown'; slot: Slot; part: FarmPart; x: number; z: number }
  | { type: 'farmPainted'; slot: Slot; part: PaintPart }
  | { type: 'opened'; slot: Slot; chest: number; x: number; z: number }
  | { type: 'shaken'; slot: Slot; palm: number; x: number; z: number; fruit: FruitId | null }
  | { type: 'sledging'; slot: Slot }
  | ReturnType<typeof ride>[number]
  | ReturnType<typeof meetWild>
  | { type: 'mined'; slot: Slot; rock: number; x: number; z: number; stone: boolean }
  | { type: 'rode'; slot: Slot }
  | { type: 'crafted'; slot: Slot; id: CraftId }
  | { type: 'cartCame'; slot: Slot; x: number; z: number; crops: number }
  | { type: 'netMissed'; slot: Slot; x: number; z: number }
  | { type: 'knocked'; slot: Slot; tree: number; x: number; z: number; log: boolean }
  | { type: 'foraged'; slot: Slot; id: ForageId; x: number; z: number }
  | { type: 'cast' | 'fishBites' | 'fishAway'; slot: Slot; x: number; z: number }
  | ({ type: 'found'; slot: Slot; x: number; z: number } & Found)
  | { type: 'donated'; slot: Slot; id: FindId; count: number }
  | { type: 'flowerBought' | 'flowerReturned'; slot: Slot; kind: FlowerId }
  | { type: 'flowerPlanted' | 'flowerPicked' | 'flowerTaken'; slot: Slot; kind: FlowerId; x: number; z: number }
  | { type: 'flowersWatered'; slot: Slot; at: { x: number; z: number }[] }
  | { type: 'flowersMixed'; flowers: { kind: FlowerId; x: number; z: number }[] }
  | { type: 'bouquetTied'; slot: Slot; id: BouquetId }
  | { type: 'lessonDone'; slot: Slot; game: LessonId; stars: number }
  | { type: 'switched'; slot: Slot; deco: number; kind: DecoKind; on: boolean }
  | { type: 'played'; slot: Slot; x: number; z: number; tune: number }
  | { type: 'hugged'; slot: Slot; x: number; z: number }
  | { type: 'restyled'; slot: Slot; room: number; part: 'wall' | 'floor'; bought: boolean }
  | { type: 'gifted'; slot: Slot; villager: FriendId; favourite: boolean }
  | { type: 'wishGranted'; slot: Slot; villager: FriendId; coins: number; present: PaidSeed | DecoKind }
  | { type: 'heart'; villager: FriendId; hearts: number }
  | { type: 'friendsHelped'; helps: Help[] }
  | { type: 'baking'; slot: Slot; id: BakeId }
  | { type: 'ate'; slot: Slot; id: BakeId; table: number }
  | { type: 'bakeReady'; id: BakeId }
  | { type: 'bakeTaken'; slot: Slot; items: BakeId[]; golden: boolean }
  | { type: 'animalPainted'; slot: Slot; animal: number; kind: AnimalKind }
  | { type: 'decoBought' | 'decoReturned'; slot: Slot; kind: DecoKind }
  | { type: 'decoPlaced'; slot: Slot; deco: number; kind: DecoKind; x: number; z: number }
  | { type: 'decoTaken'; slot: Slot; kind: DecoKind; x: number; z: number }
  | { type: 'decoPainted'; slot: Slot; x: number; z: number; color: number }
  | { type: 'satDown'; slot: Slot }
  | { type: 'cosier'; kind: DecoKind; hearts: number }
  | { type: 'giftPiece'; kind: DecoKind }
  | { type: 'openMenu'; slot: Slot; menu: 'animal'; animal: number }
  | { type: 'petted' | 'animalBought' | 'animalComes' | 'animalStays' | 'animalReturned'; slot: Slot; animal: number; kind: AnimalKind }
  | { type: 'fed'; slot: Slot; animal: number; kind: AnimalKind; favourite: boolean }
  | { type: 'fencePlaced' | 'fencePicked'; slot: Slot; gx: number; gz: number }
  | { type: 'collected'; slot: Slot; good: Good['id']; golden: boolean; x: number; z: number }
  | { type: 'greeted'; slot: Slot; villager: FriendId; hint: Hint }
  | { type: 'waved' | 'hopped' | 'wentToBed'; slot: Slot }
  | { type: 'morning' | 'rain' }
  | { type: 'newSeason'; season: SeasonId }
  | { type: 'partyTomorrow' | 'party'; season: SeasonId }
  | { type: 'eggFound'; slot: Slot; x: number; z: number; found: number }
  | { type: 'allEggs' }
  | { type: 'eggsLeft' | 'rocketsWait' | 'soupEaten'; slot: Slot }
  | { type: 'rocket'; slot: Slot; color: number }
  | { type: 'soupAdded'; slot: Slot; crop: CropId; kinds: number }
  | { type: 'hung'; slot: Slot; kind: number }
  | { type: 'parcelOpened'; slot: Slot; present: DecoKind; x: number; z: number }
  | { type: 'gift'; hat: GiftHat }
  | { type: 'villagerArrived'; id: 'newcomer' | (typeof ARRIVALS)[number]['friend'] };

/** Who comes to live here on the morning after an idea. */
const ARRIVALS = [
  { idea: 'bakery', friend: 'baker' },
  { idea: 'museum', friend: 'curator' },
  { idea: 'flowerShop', friend: 'florist' },
  { idea: 'school', friend: 'teacher' },
  { idea: 'workshop', friend: 'smith' },
] as const;

/** How many little tunes the piano knows. */
export const TUNES = 3;

/** Hands over a special hat, once. */
function gift(world: World, hat: GiftHat): GameEvent[] {
  if (world.gifts.includes(hat)) return [];
  world.gifts.push(hat);
  return [{ type: 'gift', hat }];
}

/** A friendship grows; the last heart of some brings a hat. */
function befriend(world: World, villager: FriendId, points: number): GameEvent[] {
  return addPoints(world, villager, points).flatMap((hearts) => {
    const { hat } = FRIENDS[villager];
    return [{ type: 'heart' as const, villager, hearts }, ...(hat && hearts === MAX_HEARTS ? gift(world, hat) : [])];
  });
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
  const pack = packOf(world, player);
  switch (action) {
    case 'plant': {
      const crop = CROP_IDS.find((id) => id === player.held);
      if (!crop) return [];
      // The tile in front goes first, so a last seed lands where the child is looking.
      const order = [tile, ...row(world, tile, world.ideas.includes('seedBag')).filter((i) => i !== tile)];
      const tiles = order.filter((i) => plant(world, pack, i, crop)).sort((a, b) => a - b);
      return [{ type: 'planted', slot, tiles }];
    }
    case 'water': {
      const tiles = row(world, tile, world.ideas.includes('bigCan')).filter((i) => water(world, i));
      return [{ type: 'watered', slot, tiles }];
    }
    case 'harvest': {
      const result = harvest(world, pack, tile);
      if (!result) return [];
      return [{ type: 'harvested', slot, tile, ...result }, ...(result.golden ? gift(world, 'goldenCrown') : [])];
    }
    case 'placeSprinkler':
      if (player.held === 'bigSprinkler') {
        pack.bigSprinklers--;
        world.tiles[tile]!.big = true;
      } else pack.sprinklers--;
      Object.assign(world.tiles[tile]!, { sprinkler: true }, ownerOf(world, pack));
      if (world.arrival === 'none') world.arrival = 'pending';
      return [{ type: 'sprinklerPlaced', slot, tile }, ...gift(world, 'sprinklerCap')];
    case 'pickSprinkler': {
      const owner = ownerPack(world, world.tiles[tile]!, pack);
      if (world.tiles[tile]!.big) owner.bigSprinklers++;
      else owner.sprinklers++;
      delete world.tiles[tile]!.by;
      world.tiles[tile]!.sprinkler = false;
      delete world.tiles[tile]!.big;
      return [{ type: 'sprinklerPicked', slot, tile }];
    }
  }
}

function decorate(world: World, player: Player, kind: DecoKind): GameEvent[] {
  const deco = placeDeco(world, player, kind);
  if (!deco) return [];
  const events: GameEvent[] = [{ type: 'decoPlaced', slot: player.slot, deco: deco.id, kind, x: deco.gx, z: deco.gz }];
  const cosier = growCosy(world, packOf(world, player), kind);
  if (!cosier) return events;
  return [...events, { type: 'cosier', kind, hearts: cosier.hearts }, ...unwrap(world, cosier.present)];
}

/** The present that comes with a number of hearts or finds. */
const unwrap = (world: World, present: { hat?: GiftHat; piece?: DecoKind } | undefined): GameEvent[] => [
  ...(present?.hat ? gift(world, present.hat) : []),
  ...(present?.piece ? [{ type: 'giftPiece' as const, kind: present.piece }] : []),
];

function tend(world: World, player: Player, { gx, gz, action }: Extract<Target, { kind: 'flower' }>): GameEvent[] {
  const { slot } = player;
  const at = { x: gx, z: gz };
  if (action === 'plant') {
    const kind = player.held as FlowerId;
    return plantFlower(world, packOf(world, player), kind, { gx, gz }) ? [{ type: 'flowerPlanted', slot, kind, ...at }] : [];
  }
  const flower = flowerAt(world, gx, gz)!;
  if (action === 'water') return [{ type: 'flowersWatered', slot, at: waterFlowers(world, flower).map((f) => ({ x: f.gx, z: f.gz })) }];
  if (action === 'pick') pickFlower(world, packOf(world, player), flower);
  else takeFlower(world, player, flower);
  return [{ type: action === 'pick' ? 'flowerPicked' : 'flowerTaken', slot, kind: flower.kind, ...at }];
}

/** What a lamp, piano, teddy, bed or collecting cart does. */
function enjoy(world: World, player: Player, deco: Decoration): GameEvent[] {
  const { slot } = player;
  const at = { slot, x: deco.gx, z: deco.gz };
  switch (DECORATIONS[deco.kind].use) {
    case 'switch':
      if (deco.off) delete deco.off;
      else deco.off = true;
      return [{ type: 'switched', slot, deco: deco.id, kind: deco.kind, on: !deco.off }];
    case 'play':
      player.tune = (player.tune + 1) % TUNES;
      return [{ type: 'played', ...at, tune: player.tune }];
    case 'hug':
      return [{ type: 'hugged', ...at }];
    case 'sleep':
      return sleep(player, { x: deco.gx, z: deco.gz, turn: deco.turn, id: deco.id });
    case 'collect':
      return [{ type: 'cartCame', ...at, crops: collectCrops(world, packOf(world, player)) }];
    default:
      return [];
  }
}

/** Something new for the museum. */
function give(world: World, player: Player, id: FindId): GameEvent[] {
  const { slot } = player;
  const thanks = donate(world, packOf(world, player), id);
  return thanks ? [{ type: 'donated', slot, id, count: thanks.count }, ...unwrap(world, thanks.present)] : [];
}

/** Two children in one bed lie side by side. */
function sleep(player: Player, bed: NonNullable<Player['bedAt']>): GameEvent[] {
  const side = player.slot === 0 ? -0.22 : 0.22;
  const angle = (bed.turn * Math.PI) / 2;
  player.inBed = true;
  player.bedAt = { ...bed, x: bed.x + Math.cos(angle) * side, z: bed.z - Math.sin(angle) * side };
  return [{ type: 'wentToBed', slot: player.slot }];
}

function hop(player: Player): GameEvent[] {
  if (player.hopTicks > 0) return [];
  player.line = null;
  player.hopTicks = HOP_TICKS;
  return [{ type: 'hopped', slot: player.slot }];
}

function act(world: World, player: Player): GameEvent[] {
  const { slot } = player;
  if (player.sledge) return hop(player);
  const pack = packOf(world, player);
  const target = findTarget(world, slot);
  if (!target) return [{ type: 'waved', slot }];
  switch (target.kind) {
    case 'tile':
      return workTile(world, player, target);
    case 'chest':
      return [{ type: 'openMenu', slot, menu: 'chest' }];
    case 'child':
      return [{ type: 'openMenu', slot, menu: 'give' }];
    case 'crate':
      return [{ type: 'openMenu', slot, menu: 'sell' }];
    case 'shop': case 'bargain':
      return [{ type: 'openMenu', slot, menu: 'shop' }];
    case 'table':
      return [{ type: 'openMenu', slot, menu: 'treat' }];
    case 'animalStore': case 'decoCart': case 'decoBox': case 'museum': case 'flowerShop': case 'school': case 'workshop':
      return [{ type: 'openMenu', slot, menu: target.kind }];
    case 'flower':
      return tend(world, player, target);
    case 'placeDeco':
      return decorate(world, player, target.deco);
    case 'deco':
      if (target.action === 'card') return [{ type: 'openMenu', slot, menu: 'deco', deco: target.id }];
      if (target.action !== 'sit') return enjoy(world, player, decoById(world, target.id)!);
      return sitDown(world, player, decoById(world, target.id)!) ? [{ type: 'satDown', slot }] : [];
    case 'fence': {
      const { gx, gz } = target;
      if (target.action === 'place') return placeFence(world, player, gx, gz) ? [{ type: 'fencePlaced', slot, gx, gz }] : [];
      pickFence(world, player, gx, gz);
      return [{ type: 'fencePicked', slot, gx, gz }];
    }
    case 'animal': {
      const animal = animalById(world, target.id)!;
      const about = { slot, animal: animal.id, kind: animal.kind };
      if (target.action === 'card') return [{ type: 'openMenu', slot, menu: 'animal', animal: animal.id }];
      if (target.action === 'stay') {
        stay(world, animal, player);
        return [{ type: 'animalStays', ...about }];
      }
      animal.petted = true;
      return [{ type: 'petted', ...about }];
    }
    case 'ideaTree':
      return [{ type: 'openMenu', slot, menu: 'ideas' }];
    case 'wardrobe':
      return [{ type: 'openMenu', slot, menu: 'wardrobe' }];
    case 'bed':
      return sleep(player, { x: dwellingX(dwellingAt(player.x)) + PLACES.bed.x, z: PLACES.bed.z, turn: 0, id: null });
    case 'enter':
      goIn(player, target.place);
      receive(world, target.place);
      return [{ type: 'wentIn', slot }];
    case 'exit':
      goOut(player, target.place);
      return [{ type: 'wentOut', slot }];
    case 'stand':
      return world.given.includes(target.id) ? [{ type: 'admired', slot, id: target.id }] : give(world, player, target.id);
    case 'donationBox':
      return [{ type: 'donations', slot, coins: emptyDonations(world) }];
    case 'lesson':
      return [{ type: 'openMenu', slot, menu: 'lesson', game: target.game }];
    case 'homeDoor':
      Object.assign(player, ENTRANCE, { facing: Math.PI, hopTicks: 0 });
      return [{ type: 'wentIn', slot }];
    case 'farmDoor':
      Object.assign(player, { x: dwellingX(target.farm + 1) + ENTRANCE.x, z: ENTRANCE.z, facing: Math.PI, hopTicks: 0 });
      return [{ type: 'wentIn', slot }];
    case 'farmBoard':
      return [{ type: 'openMenu', slot, menu: 'farm' }];
    case 'doormat': {
      const plot = plotAt(player.x);
      const door = plot === null ? PLACES.homeDoor : farmDoor(plot);
      Object.assign(player, { x: door.x, z: door.z + 1.4, facing: 0, hopTicks: 0 });
      return [{ type: 'wentOut', slot }];
    }
    case 'gate': {
      const { to } = target;
      // Everybody arrives with their back to the gate.
      const west = -Math.PI / 2;
      const { beachGate, forestGate, mountainGate, farmGate } = PLACES;
      const from = regionOf(player.x);
      const home =
        from === 'forest' ? { x: forestGate.x + 1.8, z: forestGate.z, facing: -west }
        : from === 'farms' ? { x: farmGate.x - 1.8, z: farmGate.z, facing: west }
        : from === 'mountains' ? { x: mountainGate.x, z: mountainGate.z + 1.8, facing: 0 }
        : { x: beachGate.x, z: beachGate.z - 1.8, facing: Math.PI };
      const at = {
        beach: from === 'island' ? { x: BEACH_BOAT.x - 2, z: BEACH_BOAT.z, facing: west } : { ...BEACH_ENTRANCE, facing: Math.PI },
        island: from === 'reef' ? { ...LAGOON_SIDE, facing: 0 } : { ...ISLAND_ENTRANCE, facing: Math.PI },
        forest: { ...FOREST_ENTRANCE, facing: west },
        mountains: from === 'cave' ? { x: CAVE_MOUTH.x, z: CAVE_MOUTH.z + 1.8, facing: 0 } : from === 'snow' ? { x: CABLE_BASE.x, z: CABLE_BASE.z + 1.6, facing: 0 } : { ...MOUNTAIN_ENTRANCE, facing: Math.PI },
        snow: { ...SNOW_ENTRANCE, facing: Math.PI },
        cave: { ...CAVE_ENTRANCE, facing: Math.PI },
        farms: { x: plotX(Math.max(0, ownPlot(world, player.avatarId))) + FARM_ENTRANCE.x, z: FARM_ENTRANCE.z, facing: Math.PI },
        village: home,
      }[to];
      Object.assign(player, at, { hopTicks: 0 });
      return [{ type: 'travelled', slot, to }];
    }
    case 'stage': {
      const season = festivalOf(world);
      if (season === 'spring') return [{ type: 'eggsLeft', slot }];
      if (season === 'summer' && !lightUp(world)) return [{ type: 'rocketsWait', slot }];
      return [{ type: 'openMenu', slot, menu: 'party' }];
    }
    case 'parcel': {
      const opened = openParcel(world, player);
      return opened ? [{ type: 'parcelOpened', slot, present: opened.present, ...PARCELS[slot] }, ...unwrap(world, opened.thanks)] : [];
    }
    case 'sledge':
      startRide(world, player);
      return [{ type: 'sledging', slot }];
    case 'wild':
      return [meetWild(world, player, world.wild.find((a) => a.kind === target.id)!)];
    case 'insect':
      return [swing(world, player, world.insects.find((i) => i.id === target.id)!, helps(world, 'curator', 1))];
    case 'tree': {
      const { x, z } = LOG_TREES[target.index]!;
      return [{ type: 'knocked', slot, tree: target.index, x, z, log: knock(world, pack, target.index) }];
    }
    case 'rock': {
      const { x, z } = ORES[target.index]!;
      Object.assign(player, { held: 'pickaxe', deco: null });
      const { stone, found } = tap(world, pack, target.index);
      return [{ type: 'mined', slot, rock: target.index, x, z, stone }, ...(found ? [{ type: 'found' as const, slot, ...found, x, z }] : [])];
    }
    case 'clam': {
      const { x, z } = CHESTS[target.index]!;
      return [{ type: 'opened', slot, chest: target.index, x, z }, { type: 'found', slot, ...openChest(world, pack, target.index), x, z }];
    }
    case 'palm': {
      const { x, z } = ISLAND_PALMS[target.index]!;
      return [{ type: 'shaken', slot, palm: target.index, x, z, fruit: shake(world, pack, target.index) }];
    }
    case 'mineCart':
      Object.assign(player, rideFrom(world, target.hall), { facing: 0, hopTicks: 0 });
      return [{ type: 'rode', slot }];
    case 'water': {
      const { x, z } = target;
      castLine(world, player, target);
      return [{ type: 'cast', slot, x, z }];
    }
    case 'line':
      return pull(world, player, player.line!, helps(world, 'curator', 1));
    case 'catalog':
      return [{ type: 'openMenu', slot, menu: 'catalog', room: target.room }];
    case 'bakery':
      return somethingReady(world) ? [{ type: 'bakeTaken', slot, ...takeBakes(world, pack) }] : [{ type: 'openMenu', slot, menu: 'bakery' }];
    case 'villager': {
      const { id: villager } = target;
      if (world.friends[villager].hello) return [{ type: 'openMenu', slot, menu: 'friend', villager }];
      world.friends[villager].hello = true;
      return [{ type: 'greeted', slot, villager, hint: hintFor(world, pack) }, ...befriend(world, villager, POINTS.hello)];
    }
  }
}

function care(world: World, player: Player, command: Extract<Command, { animal: number }>): GameEvent[] {
  const animal = animalById(world, command.animal);
  if (!animal) return [];
  const about = { slot: player.slot, animal: animal.id, kind: animal.kind };
  switch (command.type) {
    case 'come':
      animal.follow = player.slot;
      return [{ type: 'animalComes', ...about }];
    case 'feed':
      return feed(packOf(world, player), animal, command.crop) ? [{ type: 'fed', ...about, favourite: animal.fed === 2 }] : [];
    case 'rename':
      animal.name = command.name.trim().slice(0, 20) || animal.name;
      return [];
    case 'animalColor':
      if (!helps(world, 'newcomer', 1)) return [];
      animal.color = (animal.color + 1) % (RAINBOW + 1);
      return [{ type: 'animalPainted', ...about }];
    case 'returnAnimal':
      returnAnimal(world, packOf(world, player), animal);
      return [{ type: 'animalReturned', ...about }];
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
  const pack = packOf(world, player);
  switch (command.type) {
    case 'leave':
      world.players = world.players.filter((p) => p !== player);
      return [];
    case 'move':
      walk(world, player, command.x, command.z);
      return [];
    case 'do':
      return act(world, player);
    case 'hop':
      return hop(player);
    case 'cycle':
      cycleHeld(world, player, command.dir);
      return [];
    case 'buy':
      return buy(world, pack, command.item) ? [{ type: 'bought', slot, item: command.item }] : [];
    case 'sellBack':
      return sellBack(pack, command.item) ? [{ type: 'soldBack', slot, item: command.item }] : [];
    case 'sell': {
      const coins = command.crop === 'all' ? sellBasket(pack) : sellOne(pack, command.crop);
      return coins > 0 ? [{ type: 'sold', slot, coins }] : [];
    }
    case 'transfer': {
      const { from, to, key } = command;
      const count = transfer(world, player, from, to, key, command.amount);
      return count > 0 ? [{ type: 'moved', slot, from, to, key, count }] : [];
    }
    case 'emptyChest':
      return emptyChest(world, player, command.fairly) > 0 ? [{ type: 'chestEmptied', slot, fairly: command.fairly }] : [];
    case 'payIdea': {
      const paid = payIdea(world, pack, command.id);
      if (!paid) return [];
      if (!paid.done) return [{ type: 'ideaPaid', slot, id: command.id, coins: paid.coins }];
      if (command.id === 'beachPath') washShells(world);
      openRocks(world);
      if (command.id === 'cableCar') snowMorning(world);
      if (command.id === 'boat') islandMorning(world);
      if (command.id === 'cableCar' || command.id === 'boat') wildMorning(world);
      if (command.id === 'forestPath') {
        forestMorning(world);
        fillInsects(world);
      }
      return [{ type: 'ideaBought', slot, id: command.id }];
    }
    case 'layFence': {
      const { gx, gz } = cellAhead(player);
      if (player.held !== 'fence' || player.fenceCell === `${gx},${gz}`) return [];
      return placeFence(world, player, gx, gz) ? [{ type: 'fencePlaced', slot, gx, gz }] : [];
    }
    case 'buyAnimal': {
      const animal = buyAnimal(world, player, command.kind);
      return animal ? [{ type: 'animalBought', slot, animal: animal.id, kind: animal.kind }] : [];
    }
    case 'buyDeco':
      return buyDeco(world, player, command.kind) ? [{ type: 'decoBought', slot, kind: command.kind }] : [];
    case 'returnDeco':
      return returnDeco(pack, command.kind) ? [{ type: 'decoReturned', slot, kind: command.kind }] : [];
    case 'chooseDeco':
      if (pack.decoBox[command.kind] > 0) Object.assign(player, { held: 'decoBox', deco: command.kind });
      return [];
    case 'takeDeco': {
      const deco = decoById(world, command.deco);
      if (!deco) return [];
      takeDeco(world, player, deco);
      return [{ type: 'decoTaken', slot, kind: deco.kind, x: deco.gx, z: deco.gz }];
    }
    case 'paintDeco': {
      const deco = decoById(world, command.deco);
      if (!deco || !DECO_COLORS[command.color]) return [];
      deco.color = player.decoColor = command.color;
      return [{ type: 'decoPainted', slot, x: deco.gx, z: deco.gz, color: command.color }];
    }
    case 'giveGift': {
      const points = giveGift(world, pack, command.villager, command.item);
      if (!points) return [];
      return [{ type: 'gifted', slot, villager: command.villager, favourite: isFavourite(command.villager, command.item) }, ...befriend(world, command.villager, points)];
    }
    case 'grantWish': {
      const thanks = grantWish(world, pack, command.villager);
      return thanks ? [{ type: 'wishGranted', slot, villager: command.villager, ...thanks }, ...befriend(world, command.villager, POINTS.wish)] : [];
    }
    case 'bake':
      return bakeryOpen(world) && bake(world, pack, command.id) ? [{ type: 'baking', slot, id: command.id }] : [];
    case 'treat': {
      const treat = eatTreat(world, player, command.id);
      return treat ? [{ type: 'ate', slot, id: command.id, table: treat.table }, ...treat.company.flatMap((id) => befriend(world, id, POINTS.treat))] : [];
    }
    case 'craft':
      return craft(world, player, command.id) ? [{ type: 'crafted', slot, id: command.id }] : [];
    case 'donate':
      return give(world, player, command.id);
    case 'buyFlower':
      return buyFlower(world, player, command.kind) ? [{ type: 'flowerBought', slot, kind: command.kind }] : [];
    case 'returnFlower':
      return returnFlower(pack, command.kind) ? [{ type: 'flowerReturned', slot, kind: command.kind }] : [];
    case 'sellFlowers': {
      const coins = sellFlowers(pack, command.kind);
      return coins > 0 ? [{ type: 'sold', slot, coins }] : [];
    }
    case 'tieBouquet':
      return tieBouquet(world, pack, command.id) ? [{ type: 'bouquetTied', slot, id: command.id }] : [];
    case 'lesson': {
      if (!schoolOpen(world)) return [];
      const { stars, present } = finishLesson(world, pack, player.avatarId, command.game, command.mistakes);
      return [{ type: 'lessonDone', slot, game: command.game, stars }, ...unwrap(world, present)];
    }
    case 'rocket': {
      const { color } = command;
      const done = launch(world, color);
      return done ? [{ type: 'rocket', slot, color }, ...unwrap(world, done.thanks)] : [];
    }
    case 'soup': {
      const { crop } = command;
      const done = addToSoup(world, pack, crop);
      return done ? [{ type: 'soupAdded', slot, crop, kinds: done.kinds }, ...unwrap(world, done.thanks)] : [];
    }
    case 'eatSoup': {
      const done = eatSoup(world);
      return done ? [{ type: 'soupEaten', slot }, ...unwrap(world, done.thanks)] : [];
    }
    case 'hang': {
      const { kind } = command;
      const done = hang(world, kind);
      return done ? [{ type: 'hung', slot, kind }, ...unwrap(world, done.thanks)] : [];
    }
    case 'restyle': {
      const { room, part } = command;
      const done = restyle(world, pack, room, part, command.style);
      return done ? [{ type: 'restyled', slot, room, part, bought: done === 'bought' }] : [];
    }
    case 'growFarm': {
      const { part } = command;
      const at = growFarm(world, pack, player, part);
      return at ? [{ type: 'farmGrown', slot, part, ...at }] : [];
    }
    case 'paintFarm':
      return paintFarm(world, player, command.part, command.color) ? [{ type: 'farmPainted', slot, part: command.part }] : [];
    case 'come': case 'feed': case 'animalColor': case 'rename': case 'returnAnimal':
      return care(world, player, command);
    case 'saveAvatar':
      saveAvatar(world, command.avatar);
      return [];
  }
}

/** One step of time. */
function tick(world: World): GameEvent[] {
  growTiles(world);
  moveVillagers(world);
  moveAnimals(world);
  moveInsects(world);
  moveWild(world);
  const events: GameEvent[] = runOven(world).map((id) => ({ type: 'bakeReady', id }));
  const { morning } = advanceClock(world);
  if (weather(world)) events.push({ type: 'rain' });
  if (!morning) return events;
  world.calendar++;
  animalMorning(world);
  if (museumOpen(world)) fillDonations(world);
  newBargain(world);
  washShells(world);
  forestMorning(world);
  rocksMorning(world);
  snowMorning(world);
  islandMorning(world);
  wildMorning(world);
  events.push({ type: 'morning' });
  if (seasonDay(world) === 0) events.push({ type: 'newSeason', season: seasonOf(world) });
  if (seasonDay(world) === SEASON_DAYS - 2) events.push({ type: 'partyTomorrow', season: seasonOf(world) });
  const mixed = flowersMorning(world);
  if (mixed.length > 0) events.push({ type: 'flowersMixed', flowers: mixed.map(({ kind, gx, gz }) => ({ kind, x: gx, z: gz })) });
  const helped = friendsMorning(world);
  if (world.arrival === 'pending') {
    world.arrival = 'done';
    welcome(world, 'newcomer');
    events.push({ type: 'villagerArrived', id: 'newcomer' }, ...gift(world, 'partyHat'));
  }
  for (const { idea, friend } of ARRIVALS) {
    if (!world.ideas.includes(idea) || world.villagers.some((v) => v.id === friend)) continue;
    welcome(world, friend);
    events.push({ type: 'villagerArrived', id: friend });
  }
  if (helped.length > 0) events.push({ type: 'friendsHelped', helps: helped });
  return events;
}

/** After these, eager pressing must not tell an animal to stay behind. */
const EXCITING: GameEvent['type'][] = ['animalJoined', 'slid', 'opened', 'shaken', 'knocked', 'mined', 'found'];
const BUSY = 2 * STEPS_PER_SECOND;
/** Whoever walked this far from the bed may sleep again. */
const AWAKE = 1;

/** Until the morning, but a nap before joining in with a festival ends that evening. */
const stepsAsleep = (world: World): number =>
  festivalOf(world) && !world.party.thanked && world.clock >= MORNING && world.clock < EVENING ? EVENING - world.clock : stepsUntilMorning(world);

/** Runs the commands in order, then one step of time, or a whole night when everyone is in bed. */
export function step(world: World, commands: Command[]): GameEvent[] {
  for (const player of world.players) player.moving = false;
  const events: GameEvent[] = [];
  for (const command of commands) {
    events.push(...run(world, command));
    dropMissingItems(world);
  }
  for (const player of world.players) {
    player.still = player.moving ? 0 : player.still + 1;
    if (player.hopTicks > 0) player.hopTicks--;
    if (player.busy > 0) player.busy--;
    if (player.woke && Math.hypot(player.x - player.woke.x, player.z - player.woke.z) > AWAKE) player.woke = null;
    if (player.seat && !seatPlace(world, player.seat)) player.seat = null;
    events.push(...fish(world, player), ...ride(world, player));
    glide(world, player);
    events.push(...pushSnowballs(world, player), ...bathe(world, player), ...dive(player));
    const bed = player.bedAt?.id;
    if (player.inBed && bed && !decoById(world, bed)) player.inBed = false;
  }
  const asleep = world.players.length > 0 && world.players.every((p) => p.inBed);
  const steps = asleep ? stepsAsleep(world) : 1;
  for (let i = 0; i < steps; i++) {
    // Nobody hears the rain while asleep.
    const news = tick(world).filter((e) => !asleep || e.type !== 'rain');
    events.push(...news);
    if (!runFestival(world)) continue;
    events.push({ type: 'party', season: festivalOf(world)! });
    // Unless they are welcoming somebody new.
    if (asleep && !news.some((e) => e.type === 'villagerArrived')) gather(world);
  }
  for (const { thanks, ...egg } of collectEggs(world)) events.push({ type: 'eggFound', ...egg }, ...(egg.found === EGGS ? [{ type: 'allEggs' as const }] : []), ...unwrap(world, thanks));
  for (const { id: good, ...found } of collectGoods(world)) events.push({ type: 'collected', good, ...found });
  for (const found of collectShells(world)) events.push({ type: 'found', ...found });
  for (const found of collectCrystals(world)) events.push({ type: 'found', ...found });
  for (const found of collectCorals(world)) events.push({ type: 'found', ...found });
  for (const forage of collectForage(world)) events.push({ type: 'foraged', ...forage });
  if (asleep) {
    if (world.rain > 0) events.push({ type: 'rain' });
    for (const player of world.players) Object.assign(player, { inBed: false, woke: { x: player.x, z: player.z } });
  }
  for (const event of events) if (EXCITING.includes(event.type) && 'slot' in event) Object.assign(playerAt(world, event.slot) ?? {}, { busy: BUSY });
  return events;
}
