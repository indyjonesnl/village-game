import { PLOTS } from '../data/farms';
import { DOORMAT, DOORWAY_HALF, DOORWAY_Z, DOORWAYS, dwellingAt, dwellingX, FIXED, INDOOR_X, ROOM_BACK, ROOM_FRONT, ROOMS, STYLES } from '../data/house';
import { STAGE } from '../data/festivals';
import { GAP, MUSEUM_ROOMS } from '../data/interiors';
import type { Point } from '../data/layout';
import { BEACH } from './beach';
import { FARM_AREA } from './farms';
import { FOREST } from './forest';
import { ISLAND, REEF } from './island';
import { CAVE, MOUNTAINS } from './mountains';
import { freeIn, isFree, moveCircle, moveIn } from './movement';
import { isIndoors, regionOf } from './regions';
import { festivalOf } from './seasons';
import { INTERIOR_AREAS } from './interiors';
import { HILL, SNOW } from './snow';
import type { Pack, World } from './types';

const TOUCH = 1e-6;

export { isIndoors } from './regions';
/** Rooms are numbered through: first those of the family house, then those of each farmhouse. */
export const firstRoom = (x: number): number => dwellingAt(x) * ROOMS.length;
export const roomOpen = (world: World, room: number): boolean => {
  if (room >= ROOMS.length) {
    const farm = world.farms[Math.floor(room / ROOMS.length) - 1];
    return !!farm && room % ROOMS.length <= farm.house;
  }
  const found = ROOMS[room];
  return !!found && (found.idea === null || world.ideas.includes(found.idea));
};
/** The wallpaper and floor of a room. */
export const roomStyle = (world: World, room: number) =>
  (room < ROOMS.length ? world.home.rooms : world.farms[Math.floor(room / ROOMS.length) - 1]!.rooms)[room % ROOMS.length]!;

/** Whether a circle fits here, inside the walls and clear of what belongs to the house. */
function houseFree(world: World, wx: number, z: number, radius: number): boolean {
  const x = wx - dwellingX(dwellingAt(wx));
  const first = firstRoom(wx);
  const r = radius - TOUCH;
  if (FIXED.some((f) => Math.abs(f.x - x) < f.w / 2 + r && Math.abs(f.z - z) < f.d / 2 + r)) return false;
  if (ROOMS.some((room, i) => x >= room.x0 + r && x <= room.x1 - r && z >= ROOM_BACK + r && z <= ROOM_FRONT - r && roomOpen(world, first + i))) return true;
  return DOORWAYS.some((door) => Math.abs(door.x - x) <= radius + TOUCH && Math.abs(z - DOORWAY_Z) <= DOORWAY_HALF - r && roomOpen(world, first + door.room));
}

/** The places outside the village and the house. */
const areaOf = (x: number) => ({ beach: BEACH, forest: FOREST, mountains: MOUNTAINS, cave: CAVE, snow: SNOW, sledge: HILL, island: ISLAND, reef: REEF, farms: FARM_AREA, ...INTERIOR_AREAS, village: null, house: null, farmhouse: null })[regionOf(x)];

/** Whether a circle can be here, wherever that is. */
export function free(world: World, x: number, z: number, radius: number): boolean {
  const area = areaOf(x);
  return area ? freeIn(area, x, z, radius) : isIndoors(x) ? houseFree(world, x, z, radius) : isFree(x, z, radius);
}

/** Moves a circle, sliding along whatever it touches. */
export function move(world: World, x: number, z: number, dx: number, dz: number, radius: number): Point {
  const area = areaOf(x);
  if (area) return moveIn(area, x, z, dx, dz, radius);
  if (!isIndoors(x)) return moveCircle(x, z, dx, dz, radius, festivalOf(world) ? { kind: 'circle', ...STAGE } : undefined);
  for (const [mx, mz] of [[dx, dz], [dx / 2, dz / 2], [dx, 0], [0, dz]] as const) if (houseFree(world, x + mx, z + mz, radius)) return { x: x + mx, z: z + mz };
  return { x, z };
}

const OPENINGS = [
  ...Array.from({ length: PLOTS + 1 }, (_, i) => dwellingX(i)).flatMap((from) => DOORWAYS.map(({ x }) => ({ x: from + x, z: DOORWAY_Z, half: DOORWAY_HALF }))),
  ...MUSEUM_ROOMS.slice(1).map(({ x0 }) => ({ x: x0, ...GAP })),
];
/** Whether an inner wall stands between two points. */
export const wallBetween = (a: Point, b: Point): boolean =>
  a.x > INDOOR_X && OPENINGS.some(({ x, z, half }) => (a.x - x) * (b.x - x) < 0 && Math.abs(a.z + ((b.z - a.z) * (x - a.x)) / (b.x - a.x) - z) > half);

/** Pays once for a wallpaper or floor; after that it can go in any room, any time. */
export function restyle(world: World, pack: Pack, room: number, part: 'wall' | 'floor', style: number): 'bought' | 'changed' | null {
  const info = STYLES[part][style];
  if (!info || !roomOpen(world, room)) return null;
  const owned = part === 'wall' ? world.home.walls : world.home.floors;
  const known = owned.includes(style);
  if (!known) {
    if (pack.coins < info.price) return null;
    pack.coins -= info.price;
    owned.push(style);
  }
  roomStyle(world, room)[part] = style;
  return known ? 'changed' : 'bought';
}

/** The next point on the way to a goal in the house, around solid things where possible. */
export function wayThrough(world: World, from: Point, to: Point, blocked: (x: number, z: number) => boolean): Point {
  const key = (x: number, z: number) => x * 100 + z;
  const start = { x: Math.round(from.x), z: Math.round(from.z) };
  const goal = { x: Math.round(to.x), z: Math.round(to.z) };
  if (start.x === goal.x && start.z === goal.z) return to;
  // Searched backwards, so the first step that reaches the start is the one to take.
  const seen = new Set([key(goal.x, goal.z)]);
  const queue = [goal];
  for (let at = queue.shift(); at; at = queue.shift())
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const next = { x: at.x + dx, z: at.z + dz };
      if (seen.has(key(next.x, next.z))) continue;
      const crossing = DOORWAYS.some((d) => Math.min(at.x, next.x) < d.x && Math.max(at.x, next.x) > d.x);
      if (crossing && at.z !== DOORWAY_Z) continue;
      if (next.x === start.x && next.z === start.z) return at === goal ? to : at;
      if (!houseFree(world, next.x, next.z, 0.3) || blocked(next.x, next.z)) continue;
      seen.add(key(next.x, next.z));
      queue.push(next);
    }
  return to;
}

export const ENTRANCE: Point = { x: DOORMAT.x, z: DOORMAT.z - 1.3 };

/** Whether someone hears a music player that is on. */
export const musicNear = (world: World): boolean =>
  world.decorations.some((d) => d.kind === 'musicPlayer' && !d.off && world.players.some((p) => Math.hypot(p.x - d.gx, p.z - d.gz) < 12));
