import type { ForageId } from '../sim/types';
import type { Obstacle, Point } from './layout';

/** The forest lies even further to the left than the beach, on the same map; everything past this line belongs to it. */
export const FOREST_X = -140;
/** The clearing where children walk. */
export const WOODS = { x0: -204, x1: -176, z0: -12, z1: 10 };
/** The brook runs from the back to the front, with a bridge halfway. */
export const BROOK = { x: -198, half: 1.1 };
export const BRIDGE = { z: 0, half: 1.3 };
/** On the side of the village. */
export const FOREST_GATE: Point = { x: -176.2, z: 2 };
export const FOREST_ENTRANCE: Point = { x: FOREST_GATE.x - 1.8, z: FOREST_GATE.z };
/** Trees that drop a log. Saved villages rely on their order. */
export const LOG_TREES: Point[] = [{ x: -202, z: -7 }, { x: -201.5, z: 5.5 }, { x: -193, z: -9 }, { x: -186, z: -10 }, { x: -179.5, z: -7.5 }, { x: -192.5, z: 6 }];
export const HOLLOW_LOG = { x: -189, z: -5, w: 3, d: 1.1 };
export const FOREST_OBSTACLES: Obstacle[] = [
  ...LOG_TREES.map((tree) => ({ kind: 'circle' as const, ...tree, r: 0.55 })),
  { kind: 'box', ...HOLLOW_LOG },
  { kind: 'box', x: BROOK.x, z: (WOODS.z0 - 1 + BRIDGE.z - BRIDGE.half) / 2, w: BROOK.half * 2, d: BRIDGE.z - BRIDGE.half - WOODS.z0 + 1 },
  { kind: 'box', x: BROOK.x, z: (WOODS.z1 + 1 + BRIDGE.z + BRIDGE.half) / 2, w: BROOK.half * 2, d: WOODS.z1 + 1 - BRIDGE.z - BRIDGE.half },
];

/** This many knocks bring down a log, once a day for each tree. */
export const KNOCKS = 3;
export const WOOD_PRICE = 12;
export const FORAGE: Record<ForageId, { sellPrice: number }> = { mushroom: { sellPrice: 14 }, berries: { sellPrice: 10 } };
export const FORAGE_IDS = Object.keys(FORAGE) as ForageId[];
export const MAX_FORAGE = 8;
/** The village has room for each of its own kinds, so the rarest is never kept out. */
export const MAX_INSECTS = { forest: 6, village: 5 };
