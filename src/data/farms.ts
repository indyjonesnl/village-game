import { OWN_COLORS } from './avatars';
import type { Obstacle, Point } from './layout';

/** The farms lie beyond everything else on the map, and their houses beyond those. */
export const FARM_X = 430;
export const FARMHOUSE_X = 620;
/** One plot for every character, side by side. */
export const PLOTS = 4;
const FIRST_PLOT = 480;
export const PLOT_WIDTH = 24;
export const plotX = (plot: number): number => FIRST_PLOT + plot * PLOT_WIDTH;
/** From the back hedge to the far side of the lane. */
export const FARMS = { x0: plotX(0), x1: plotX(PLOTS), z0: -12, z1: 12.6 };

/** Everything on a plot is measured from its left edge. */
export const FARMHOUSE = { x: 6, z: -8, w: 5.6, d: 4 };
export const FARM_DOOR: Point = { x: 6, z: -5.9 };
export const FARM_BOARD: Point = { x: 9.6, z: -5.4 };
/** Where the way to the village begins, across the lane. */
export const FARM_EXIT: Point = { x: 6, z: 11.9 };
export const FARM_ENTRANCE: Point = { x: 6, z: 10.2 };
/** The little gate to the neighbours. */
export const SIDE_GATE = { z: 4, half: 1.2 };
/** A low hedge along the lane, open where the path goes through. */
export const FRONT_HEDGE = { z: 8, gap: 1.5 };
export const FARM_PATH = 0.8;
export const LANE = { z0: 8.6, z1: 12.6 };

/** The tiles of a farm in the numbering of the village field. */
export const FARM_COLUMN = 335;
export const COLUMNS_PER_PLOT = 16;
/** Blocks of soil: from column, columns, from row, rows. Saved villages rely on these and their order. */
export const FARM_FIELD: [number, number, number, number][] = [[0, 4, -3, 3], [0, 4, 0, 3], [4, 2, -3, 6]];

/** What each next size costs. */
export const FARM_PRICES = { field: [80, 250], house: [250, 500] } as const;
export type FarmPart = keyof typeof FARM_PRICES;

export const PAINT_PARTS = ['roof', 'walls', 'door', 'mat', 'fence', 'edge'] as const;
export type PaintPart = (typeof PAINT_PARTS)[number];
export const PAINTS = [...OWN_COLORS, '#fff6e4', '#5c6b7a'];
/** Only a fence can have all colours at once. */
export const RAINBOW_PAINT = PAINTS.length;
export const paintsFor = (part: PaintPart): number => PAINTS.length + (part === 'fence' ? 1 : 0);

const plots = Array.from({ length: PLOTS }, (_, i) => plotX(i));
export const FARM_OBSTACLES: Obstacle[] = plots.flatMap((x, i): Obstacle[] => {
  const { z, gap } = FRONT_HEDGE;
  const [left, right] = [FARM_DOOR.x - gap, PLOT_WIDTH - FARM_DOOR.x - gap];
  const side = [[FARMS.z0, SIDE_GATE.z - SIDE_GATE.half], [SIDE_GATE.z + SIDE_GATE.half, z]] as const;
  return [
    { kind: 'box', x: x + FARMHOUSE.x, z: FARMHOUSE.z, w: FARMHOUSE.w, d: FARMHOUSE.d },
    { kind: 'circle', x: x + FARM_BOARD.x, z: FARM_BOARD.z, r: 0.35 },
    { kind: 'box', x: x + left / 2, z, w: left, d: 0.7 },
    { kind: 'box', x: x + PLOT_WIDTH - right / 2, z, w: right, d: 0.7 },
    ...(i > 0 ? side.map(([a, b]) => ({ kind: 'box' as const, x, z: (a + b) / 2, w: 0.7, d: b - a })) : []),
  ];
});

