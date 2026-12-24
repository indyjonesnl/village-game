import type { IdeaId } from '../sim/types';
import type { Obstacle, Point } from './layout';

/** The mountains lie to the left of the forest on the same map, and the cave to the left of those. */
export const MOUNTAIN_X = -230;
export const CAVE_X = -320;
/** The slope where children walk. */
export const SLOPE = { x0: -289, x1: -263, z0: -12, z1: 10 };
/** On the side of the village. */
export const MOUNTAIN_GATE: Point = { x: -276, z: 9.8 };
export const MOUNTAIN_ENTRANCE: Point = { x: MOUNTAIN_GATE.x, z: MOUNTAIN_GATE.z - 1.8 };
/** The cable car to the snow leaves here, in front of its station. */
export const CABLE_STATION: Point = { x: -264.2, z: -3.4 };
export const CABLE_BASE: Point = { x: CABLE_STATION.x, z: CABLE_STATION.z + 1.2 };
export const CAVE_MOUTH: Point = { x: -274, z: -11.6 };

const hall = (middle: number, idea: IdeaId) => ({ middle, x0: middle - 9, x1: middle + 9, z0: -7, z1: 6, idea });
/** Halls far apart, joined by the mine cart. Each opens with its idea. */
export const HALLS = [hall(-351, 'mountainPath'), hall(-386, 'crystalHall'), hall(-421, 'ancientHall')];
export const CAVE_EXIT: Point = { x: HALLS[0]!.middle, z: HALLS[0]!.z1 - 0.2 };
export const CAVE_ENTRANCE: Point = { x: CAVE_EXIT.x, z: CAVE_EXIT.z - 1.8 };
/** Where the mine cart stops in each hall. */
export const CARTS: Point[] = HALLS.map(({ middle }) => ({ x: middle + 6.2, z: -5.2 }));

/** Rocks that glitter: on the slope (hall 0) and in the halls (1 to 3). Saved villages rely on their order. */
export const ORES: (Point & { hall: number })[] = [
  ...[{ x: -286, z: -7 }, { x: -285, z: 3 }, { x: -267, z: -7.5 }, { x: -265.5, z: 2.5 }].map((at) => ({ ...at, hall: 0 })),
  ...HALLS.flatMap(({ middle }, i) => [[-6.5, -4.5], [-1, -5], [6.5, 1.5], [-6, 1.5]].map(([x, z]) => ({ x: middle + x!, z: z!, hall: i + 1 }))),
];
export const PINES: Point[] = [{ x: -281, z: -9.5 }, { x: -287.5, z: 7 }, { x: -264.5, z: 7.5 }, { x: -270, z: -4 }];
export const BOULDER = { x: -279.5, z: -3, r: 1 };
/** Standing stones in every hall, measured from its middle. */
export const STONES = [{ x: -8, z: 5, r: 0.7 }, { x: 8, z: 5, r: 0.7 }, { x: 2.6, z: -6.2, r: 0.7 }];

const ores = (inside: boolean): Obstacle[] => ORES.filter((ore) => ore.hall > 0 === inside).map(({ x, z }) => ({ kind: 'circle', x, z, r: 0.65 }));
export const SLOPE_OBSTACLES: Obstacle[] = [...ores(false), { kind: 'circle', ...BOULDER }, { kind: 'box', ...CABLE_STATION, w: 1.8, d: 1.6 }, ...PINES.map((pine) => ({ kind: 'circle' as const, ...pine, r: 0.45 }))];
export const CAVE_OBSTACLES: Obstacle[] = [
  ...ores(true),
  ...CARTS.map((cart) => ({ kind: 'box' as const, ...cart, w: 1.7, d: 1.1 })),
  ...HALLS.flatMap(({ middle }) => STONES.map(({ x, z, r }) => ({ kind: 'circle' as const, x: middle + x, z, r }))),
];

/** This many taps open a rock, once a day. */
export const TAPS = 3;
export const STONE_PRICE = 8;
/** How often a rock holds something for the museum, and after how many empty ones it always does. */
export const TREASURE = { chance: 0.35, patience: 3 };
