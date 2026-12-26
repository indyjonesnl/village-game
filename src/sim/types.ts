import type { PaintPart } from '../data/farms';
import type { InteriorId } from '../data/interiors';
export type Slot = 0 | 1;
export type CropId = 'carrot' | 'sunflower' | 'wheat' | 'strawberry' | 'tomato' | 'pumpkin' | 'cabbage' | 'watermelon' | 'pineapple';
export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';
export type PaidSeed = Exclude<CropId, 'carrot'>;
export type IdeaId = 'sunflower' | 'bigCan' | 'strawberry' | 'bigField' | 'wideField' | 'hugeField' | 'seedBag' | 'tomato' | 'pumpkin' | 'watermelon' | 'sprinkler' | 'bakery' | 'leftRoom' | 'rightRoom' | 'beachPath' | 'museum' | 'flowerShop' | 'school' | 'forestPath' | 'mountainPath' | 'crystalHall' | 'ancientHall' | 'workshop' | 'cableCar' | 'boat';
export type GoodId = 'egg' | 'wool';
/** Everything that goes in the basket. */
export type ProductId = CropId | GoodId | BakeId | FindId | BouquetId | ForageId | FruitId | 'wood' | 'stone';
export type ForageId = 'mushroom' | 'berries';
export type FruitId = 'coconut' | 'banana';
/** They grow on the grass, and are used and sold in the flower shop. */
export type FlowerId = 'redFlower' | 'yellowFlower' | 'blueFlower' | 'orangeFlower' | 'purpleFlower' | 'greenFlower' | 'rainbowFlower';
export type BouquetId = 'bouquet' | 'fineBouquet';
export type LessonId = 'counting' | 'pairs' | 'next' | 'tune';
export type FishId = 'goldfish' | 'perch' | 'catfish' | 'mackerel' | 'clownfish' | 'crab' | 'pufferfish' | 'seahorse' | 'swordfish' | 'squid' | 'anglerfish' | 'moonfish' | 'arcticChar' | 'snowCrab' | 'icefish' | 'seaAngel';
export type CrystalId = 'starFlake' | 'fernFlake' | 'needleFlake' | 'rainbowFlake';
export type SeaId = 'branchCoral' | 'fanCoral' | 'brainCoral' | 'pearl' | 'blackPearl' | 'oldCoin' | 'compass' | 'seaCrown';
export type ShellId = 'cockle' | 'scallop' | 'spiralShell' | 'starfish' | 'sandDollar' | 'conch';
export type InsectId = 'caterpillar' | 'grasshopper' | 'bumblebee' | 'dragonfly' | 'moth' | 'firefly' | 'stagBeetle' | 'ladybird' | 'monarch' | 'peacock' | 'mantis' | 'rainbowButterfly';
export type GemId = 'quartz' | 'amethyst' | 'topaz' | 'emerald' | 'ruby' | 'diamond';
export type FossilId = 'fern' | 'ammonite' | 'trilobite' | 'dinoTooth';
/** What the museum collects. */
export type FindId = FishId | ShellId | InsectId | GemId | FossilId | CrystalId | SeaId;
/** What the smith makes. */
export type CraftId = 'bigSprinkler' | 'feeder' | 'collectCart' | 'birdhouse' | 'logBench' | 'gemLamp' | 'windmill' | 'well' | 'playhouse';
export type BakeId = 'bread' | 'cookies' | 'carrotCake' | 'strawberryTart' | 'pizza' | 'pumpkinPie' | 'forestPie' | 'tropicalCake';
export type FriendId = 'shopkeeper' | 'gardener' | 'child' | 'newcomer' | 'baker' | 'curator' | 'florist' | 'teacher' | 'smith';
export type AnimalKind = 'chicken' | 'bunny' | 'capybara' | 'penguin' | 'fox' | 'parrot' | 'turtle';
export type DecoKind =
  | 'flowerBed' | 'bush' | 'smallTree' | 'steppingStones' | 'bench' | 'picnicTable' | 'swing' | 'lantern' | 'stringLights'
  | 'campfire' | 'fountain' | 'scarecrow' | 'balloonArch' | 'snowman' | 'trough' | 'hutch' | 'gnome' | 'goldenCapybara'
  | 'chair' | 'sofa' | 'beanbag' | 'cosyBed' | 'table' | 'bookcase' | 'toyChest' | 'floorLamp' | 'fireplace' | 'piano' | 'musicPlayer' | 'fishTank' | 'teddy'
  | 'painting' | 'clock' | 'roundRug' | 'longRug' | 'moonLamp' | 'sandcastle' | 'goldenFish'
  | 'chalkboard' | 'globe' | 'schoolBell' | 'schoolBag' | 'dinoStatue'
  | 'bigEgg' | 'partyRocket' | 'soupPot' | 'lightTree'
  | Exclude<CraftId, 'bigSprinkler'>;
export type Held = CropId | FlowerId | 'trowel' | 'sprinkler' | 'bigSprinkler' | 'fence' | 'rod' | 'net' | 'pickaxe' | 'decoBox';
export type GiftHat = 'goldenCrown' | 'sprinklerCap' | 'partyHat' | 'rainbowHat' | 'butterflyHat' | 'starHat' | 'chefHat' | 'nightCap' | 'houseHat' | 'sailorHat' | 'fishHat' | 'petalHat' | 'gradCap' | 'ladybirdHat' | 'minerHat' | 'gemCrown' | 'penguinHat' | 'parrotHat' | 'chickHat' | 'rocketHat' | 'pumpkinHat' | 'treeHat';

/** What one character has with them, or what lies in the shared chest. */
export interface Pack {
  coins: number;
  seeds: Record<PaidSeed, number>;
  /** How many of the seeds were bought at half price. */
  cheap: Partial<Record<PaidSeed, number>>;
  /** Not placed yet, like the fences and decorations below. */
  sprinklers: number;
  bigSprinklers: number;
  basket: Record<ProductId, { normal: number; golden: number }>;
  fencePieces: number;
  decoBox: Record<DecoKind, number>;
  flowerSeeds: Record<FlowerId, number>;
  /** Picked, for bouquets or to sell. */
  picked: Record<FlowerId, number>;
}

/** The character it belongs to; nobody in particular when it was there before the backpacks. */
interface Owned {
  by?: string;
}

export interface Crop extends Owned {
  id: CropId;
  growth: number;
  /** The part of `growth` earned on wet soil. */
  wetGrowth: number;
}

/** The owner is that of the sprinkler; a crop has its own. */
export interface Tile extends Owned {
  gx: number;
  gz: number;
  crop: Crop | null;
  wetTicks: number;
  sprinkler: boolean;
  /** A large sprinkler, which reaches one tile further. */
  big?: true;
}

/** A character's own house and land. */
export interface Farm {
  /** The character it belongs to. */
  owner: string;
  /** How often each of them has grown. */
  field: number;
  house: number;
  rooms: Home['rooms'];
  /** Chosen colours; null is the owner's own. */
  paint: Record<PaintPart, number | null>;
}

export interface Deeds {
  harvest: number;
  water: number;
  plant: number;
  harvestStrawberry: number;
  harvestPumpkin: number;
  /** Hearts earned with all villagers together. */
  hearts: number;
  /** Cosiness hearts. */
  cosy: number;
  /** Different fish, shells and insects found. */
  finds: number;
  /** Different insects among those. */
  insects: number;
  /** Wood and stone collected by hand. */
  materials: number;
}

export interface Avatar {
  id: string;
  name: string;
  skin: number;
  face: number;
  hair: number;
  hairColor: number;
  top: number;
  topColor: number;
  bottom: number;
  bottomColor: number;
  shoes: number;
  shoesColor: number;
  hat: number | GiftHat | null;
  extra: number | null;
  /** Their own picture and colour, on everything that is theirs. No two characters have the same. */
  emblem: number;
  color: number;
}

export interface SeatRef {
  /** The decoration, and which of its seats. */
  id: number;
  spot: number;
}

/** A fishing line in the water. */
export interface Line {
  x: number;
  z: number;
  fish: FishId;
  /** Steps since the cast, until the next bite, and left of this bite. */
  age: number;
  wait: number;
  bite: number;
  misses: number;
}

/** A ride down the hill. */
export interface Sledge {
  course: number;
  /** The stars gathered on this course. */
  stars: number[];
  /** The last tree that was bumped into, or -1, and how long that still slows the ride. */
  bump: number;
  slow: number;
  /** Where the player leans in this step: sideways, and forwards (negative) or back. */
  leanX: number;
  leanZ: number;
}

export interface Player {
  slot: Slot;
  avatarId: string;
  x: number;
  z: number;
  /** Radians; 0 looks towards +z, a quarter turn looks towards +x. */
  facing: number;
  hopTicks: number;
  held: Held;
  inBed: boolean;
  /** The bed someone lies in; `turn` in quarter turns, `id` when it is a piece that can be moved. */
  bedAt: { x: number; z: number; turn: number; id: number | null } | null;
  /** The last place where this player changed a fence, so holding the button does not undo it. */
  fenceCell: string;
  /** The piece from the decoration box that goes down next, and its colour. */
  deco: DecoKind | null;
  decoColor: number;
  seat: SeatRef | null;
  /** How long this player has been pushing against something. */
  pushTicks: number;
  /** The last tune played on a piano. */
  tune: number;
  line: Line | null;
  sledge: Sledge | null;
  /** Metres per step on the ice. */
  glide: { x: number; z: number };
  moving: boolean;
  /** Steps since the last one in which this player walked. */
  still: number;
  /** Steps in which another press does not send an animal away: small hands press more than once. */
  busy: number;
  /** Where this player woke up. The bed waits until they have walked away from there, so pressing on does not skip a day. */
  woke: { x: number; z: number } | null;
}

export interface Villager {
  id: FriendId;
  x: number;
  z: number;
  facing: number;
  /** The stroll spot this villager is at or walking to. */
  spot: number;
  waitTicks: number;
  seat: SeatRef | null;
  /** Steps until this villager stops for another chat. */
  chat: number;
  /** Steps left of a visit to the children's house; 0 when not visiting. */
  guest: number;
  /** While inside a public building: why, for how many more steps, and where to. */
  visit: { place: InteriorId; as: 'host' | 'pupil' | 'guest'; left: number; x: number; z: number } | null;
}

export interface Bargain {
  item: PaidSeed | null;
}

export interface Friend {
  points: number;
  /** Today's hello and gift. */
  hello: boolean;
  gifted: boolean;
  /** Whether a child ate with them in the bakery today. */
  treated: boolean;
  wish: { item: ProductId; count: number } | null;
}

/** Something in the baker's oven; ready when no steps are left. */
export interface Bake extends Owned {
  id: BakeId;
  golden: boolean;
  ticks: number;
}

export interface Decoration extends Owned {
  id: number;
  kind: DecoKind;
  gx: number;
  gz: number;
  /** Quarter turns; 0 faces the camera. */
  turn: number;
  color: number;
  /** A lamp or music player that was switched off. */
  off?: true;
}

/** The inside of the children's house: which papers and floors they own, and what each room has. */
export interface Home {
  walls: number[];
  floors: number[];
  rooms: { wall: number; floor: number }[];
}

/** A fence piece fills one square metre around whole coordinates. */
export interface Fence extends Owned {
  gx: number;
  gz: number;
}

export interface Animal extends Owned {
  id: number;
  kind: AnimalKind;
  name: string;
  color: number;
  x: number;
  z: number;
  facing: number;
  goalX: number;
  goalZ: number;
  waitTicks: number;
  /** The player it walks along with. */
  follow: Slot | null;
  /** Today's care: 1 is fed, 2 is fed with its favourite. */
  petted: boolean;
  fed: 0 | 1 | 2;
  /** Mornings since it last gave something. */
  days: number;
}

/** An egg, some wool or a present from an animal, waiting on the grass. */
export interface Good extends Owned {
  /** Flowers are there to plant. */
  id: ProductId | FlowerId;
  golden: boolean;
  x: number;
  z: number;
}

/** A shell on the sand. */
export interface Shell {
  id: ShellId;
  golden: boolean;
  x: number;
  z: number;
}

/** A snow crystal in the valley. */
export interface Crystal {
  id: CrystalId;
  golden: boolean;
  x: number;
  z: number;
}

/** A coral on the bottom of the reef. */
export interface Coral {
  id: SeaId;
  golden: boolean;
  x: number;
  z: number;
}

/** An animal of the snow or the island that does not live in the village (yet). */
export interface Wild {
  kind: 'penguin' | 'fox' | 'parrot' | 'turtle';
  x: number;
  z: number;
  facing: number;
  goalX: number;
  goalZ: number;
  waitTicks: number;
  /** On how many days it was fed, and whether today is one of them. */
  trust: number;
  fed: boolean;
  /** Animals that lived in the village before and wait beside it to come back. */
  known?: { name: string; color: number }[];
}

export interface Snowball {
  x: number;
  z: number;
  r: number;
}

/** Up to three balls, by size as they came. With three it wears a hat. */
export interface Snowman {
  balls: number[];
  hat: Avatar['hat'];
  /** New balls beside a finished one; with three they take its place. */
  next?: number[];
}

/** An insect that sits somewhere (when it is where it wants to be) or flies there. */
export interface Insect {
  id: number;
  kind: InsectId;
  x: number;
  z: number;
  toX: number;
  toZ: number;
  /** Steps until it moves on. */
  rest: number;
  /** How often it got away; after a few times it stays put. */
  misses: number;
}

/** Something to eat on the forest floor. */
export interface Forage {
  id: ForageId;
  x: number;
  z: number;
}

/** A flower on the grass, in the square around whole coordinates. */
export interface Flower extends Owned {
  kind: FlowerId;
  gx: number;
  gz: number;
  /** Whether it can be picked. */
  bloom: boolean;
  wet: boolean;
  /** Mornings on which it could have made a new colour, but did not. */
  tries: number;
}

/** How a child does in one game at school; `good` and `hard` count games in a row. */
export interface Progress {
  level: number;
  good: number;
  hard: number;
}

export interface School {
  stars: number;
  /** Mornings since the class last made something. */
  mornings: number;
  /** By character. */
  pupils: Record<string, Partial<Record<LessonId, Progress>>>;
}

/** The festival of today. */
export interface Party {
  started: boolean;
  /** Whether the village has had its present. */
  thanked: boolean;
  /** Eggs still hidden, and how many were found. */
  eggs: { x: number; z: number; color: number }[];
  found: number;
  /** Whether rockets may go up. */
  lit: boolean;
  /** Every kind in the soup. */
  soup: CropId[];
  /** What hangs in the tree, by place, and how many were hung in all. */
  hung: number[];
  hangs: number;
  /** The characters who opened their parcel. */
  opened: string[];
}

/** The whole village. Plain data, so it can be saved as JSON. */
export interface World {
  rng: number;
  tick: number;
  /** Steps since midnight. */
  clock: number;
  day: number;
  /** Mornings since the first day of the first spring. */
  calendar: number;
  /** Steps of rain left. */
  rain: number;
  party: Party;
  /** In how many years the children joined in each festival. */
  partied: Record<SeasonId, number>;
  /** What each character has, by character. */
  packs: Record<string, Pack>;
  /** For everybody, beside the front door. */
  chest: Pack;
  /** Coins the children have put towards ideas so far. */
  savings: Partial<Record<IdeaId, number>>;
  tiles: Tile[];
  deeds: Deeds;
  ideas: IdeaId[];
  goldenSeen: boolean;
  arrival: 'none' | 'pending' | 'done';
  gifts: GiftHat[];
  avatars: Avatar[];
  players: Player[];
  villagers: Villager[];
  animals: Animal[];
  fences: Fence[];
  goods: Good[];
  decorations: Decoration[];
  /** Every kind that ever stood in the village: its cosiness hearts. */
  cosy: DecoKind[];
  friends: Record<FriendId, Friend>;
  oven: Bake[];
  home: Home;
  /** One for each character, in the order of the plots. */
  farms: Farm[];
  shells: Shell[];
  /** They come and go, and are not saved. */
  insects: Insect[];
  forage: Forage[];
  /** Knocks left before each tree in the forest drops a log; 0 when it has none today. */
  logs: number[];
  /** Taps left before each rock in the mountains opens; 0 when it has nothing today. */
  rocks: number[];
  /** Rocks opened since the last one with a gem or a fossil. */
  dull: number;
  /** Every kind ever found; the first of each is kept for the museum. */
  found: FindId[];
  given: FindId[];
  flowers: Flower[];
  school: School;
  /** Coins in the box at the museum. */
  donations: number;
  /** Today's half-price seeds. */
  bargain: Bargain;
  crystals: Crystal[];
  wild: Wild[];
  snowballs: Snowball[];
  snowmen: Snowman[];
  /** The last day on which a snowman gave a crystal. */
  snowmanDay: number;
  corals: Coral[];
  /** Whether each clam and chest in the reef still holds something today. */
  chests: boolean[];
  /** Shakes left before the fruit of each palm on the island falls; 0 when it has none today. */
  palms: number[];
}
