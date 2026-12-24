import type { Obstacle, Point } from './layout';

/** The beach lies far to the left of the village on the same map; everything past this line belongs to it. */
export const BEACH_X = -60;
/** The dry sand. The sea begins behind it. */
export const SAND = { x0: -113, x1: -87, z0: -3.6, z1: 10 };
/** Where the sand starts to slope into the sea. */
export const SHORE = -4;
export const JETTY = { x0: -97.3, x1: -95.1, z0: -11, z1: SAND.z0 + 2 };
export const BEACH_GATE: Point = { x: -103, z: 9.8 };
/** Where children arrive. */
export const BEACH_ENTRANCE: Point = { x: BEACH_GATE.x, z: BEACH_GATE.z - 1.8 };
export const PALMS: Point[] = [{ x: -110.5, z: 1 }, { x: -108, z: 6.5 }, { x: -89.5, z: 3.5 }, { x: -92.5, z: 8 }];
export const ROCKS: (Point & { r: number })[] = [{ x: -111.4, z: -2.6, r: 0.9 }, { x: -88.4, z: -2.3, r: 1.1 }];
export const BEACH_OBSTACLES: Obstacle[] = [
  ...PALMS.map((palm) => ({ kind: 'circle' as const, ...palm, r: 0.35 })),
  ...ROCKS.map((rock) => ({ kind: 'circle' as const, ...rock })),
];
export const MAX_SHELLS = 6;
