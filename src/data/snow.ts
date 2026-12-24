import type { AnimalKind, CrystalId, FishId, ProductId } from '../sim/types';
import { FISH, FISH_IDS } from './finds';
import type { Obstacle, Point } from './layout';
import { CABLE_STATION } from './mountains';

export { CABLE_BASE } from './mountains';

/** The snowy valley lies to the left of the cave on the same map, and the sledge run to the left of that. */
export const SNOW_X = -470;
export const SLEDGE_X = -600;
export const VALLEY = { x0: -545, x1: -515, z0: -12, z1: 10 };
export const SNOW_GATE: Point = { x: -522, z: 9.8 };
export const SNOW_ENTRANCE: Point = { x: SNOW_GATE.x, z: SNOW_GATE.z - 1.8 };
/** Both stations of the cable car. */
export const CARS: Point[] = [CABLE_STATION, { x: SNOW_GATE.x, z: 11.4 }];

export const LAKE = { x: -538, z: -3, r: 5.5 };
/** The hole in the ice. */
export const HOLE = { x: -538, z: -5, r: 0.7 };
export const SPRING = { x: -519.5, z: -6, r: 2.2 };
export const PINES: Point[] = [{ x: -543, z: 6 }, { x: -529, z: -10.5 }, { x: -516.5, z: 7 }, { x: -543, z: -10 }, { x: -534, z: -10.8 }, { x: -516.3, z: -1 }];

/** Low mounds of snow on which a snowman can be built. Saved villages rely on their order. */
export const SNOWMAN_SPOTS: Point[] = [{ x: -531, z: 6 }, { x: -537, z: 7 }, { x: -519, z: 3 }];
export const BALL_STARTS: Point[] = [{ x: -528.5, z: 0 }, { x: -526, z: -3.5 }];
/** Snowballs start small and grow with every metre. */
export const BALL = { start: 0.25, max: 0.7, growth: 0.05 };

export const SLEDGE_STAND: Point = { x: -524, z: -10.6 };
export const SNOW_OBSTACLES: Obstacle[] = [
  { kind: 'circle', ...HOLE },
  { kind: 'circle', x: SLEDGE_STAND.x, z: SLEDGE_STAND.z - 0.7, r: 0.8 },
  ...PINES.map((pine) => ({ kind: 'circle' as const, ...pine, r: 0.45 })),
  ...SNOWMAN_SPOTS.map((spot) => ({ kind: 'circle' as const, ...spot, r: 0.6 })),
];

const MIDDLE = -640;
/** The sledge run, away from the camera. Its trees are the same on every ride. */
export const RUN = {
  x0: MIDDLE - 5,
  x1: MIDDLE + 5,
  start: 0,
  end: -130,
  trees: (
    [[3, -12], [-3.2, -18], [0.5, -25], [3.8, -32], [-2, -36], [-4, -44], [1.8, -47], [4, -55], [-1, -58], [2.5, -66], [-3.5, -70], [0, -78], [3.6, -84], [-3.6, -87], [1.5, -95], [-2.5, -100], [4, -108], [0, -111], [-3.5, -118], [2.5, -121]] as const
  ).map(([x, z]): Point => ({ x: MIDDLE + x, z })),
};
const STAR_ROWS = [-15, -29, -41, -52, -63, -74, -91, -105];
/** Where the stars lie, for every course. */
export const STARS: Point[][] = [
  [-1, -2.5, 2, -2, 0, 2, 0, 2],
  [1, 2, -1, 1, -3, -1, 3, -1],
  [3, -1, 4, -3, 3.5, 3.5, -2, 0],
].map((course) => course.map((x, i) => ({ x: MIDDLE + x, z: STAR_ROWS[i]! })));
/** Coins for every ride, and for every star. */
export const RIDE_COINS = 5;
export const STAR_COINS = 1;

export const CRYSTALS: Record<CrystalId, { sellPrice: number; color: string }> = {
  starFlake: { sellPrice: 10, color: '#d8f3ff' },
  fernFlake: { sellPrice: 16, color: '#8fdcf5' },
  needleFlake: { sellPrice: 24, color: '#b9b2f5' },
  rainbowFlake: { sellPrice: 50, color: '#ffc4ec' },
};
export const MAX_CRYSTALS = 5;

/** Days of feeding until a wild animal comes along. */
export const TRUST = 3;
export type WildKind = Extract<AnimalKind, 'penguin' | 'fox'>;
/** Where they live, what they eat (cheapest first), and what they show when there is none. */
export const WILD: Record<WildKind, { home: Point; food: ProductId[]; wish: ProductId }> = {
  penguin: { home: { x: -535, z: 1 }, food: [...FISH_IDS].sort((a: FishId, b: FishId) => FISH[a].sellPrice - FISH[b].sellPrice), wish: 'perch' },
  fox: { home: { x: -527.5, z: -7 }, food: ['berries'], wish: 'berries' },
};
export const WILD_KINDS = Object.keys(WILD) as WildKind[];
