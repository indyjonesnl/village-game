import type { FindId, LessonId } from '../sim/types';
import { CRYSTAL_IDS, FISH, FISH_IDS, FOSSIL_IDS, GEM_IDS, INSECT_IDS, SEA_IDS, SHELL_IDS } from './finds';
import { PLACES, type Point } from './layout';

/** Buildings with an inside lie beyond the children's house on the same map. */
export const MUSEUM_X = 140;
export const SCHOOL_X = 205;
export type InteriorId = 'museum' | 'school';

/** As deep as the rooms at home. */
export const BACK = -2.5;
export const FRONT = 3.5;
/** Openings between the rooms of the museum. */
export const GAP = { z: 0.4, half: 1 };
export const WALL = 0.16;

export type Wing = 'rocks' | 'insects' | 'hall' | 'water' | 'snow' | 'island';
export const MUSEUM_ROOMS: { wing: Wing; x0: number; x1: number; ids: FindId[]; wall: string; floor: string }[] = [
  { wing: 'rocks', x0: 150, x1: 157, ids: [...GEM_IDS, ...FOSSIL_IDS], wall: '#8d7fb0', floor: '#6f6488' },
  { wing: 'insects', x0: 157, x1: 165.5, ids: INSECT_IDS, wall: '#cfe8b4', floor: '#8fbf6d' },
  { wing: 'hall', x0: 165.5, x1: 173.5, ids: [], wall: '#fff1d6', floor: '#d9a566' },
  { wing: 'water', x0: 173.5, x1: 185.5, ids: [...FISH_IDS.filter((id) => FISH[id].water !== 'ice'), ...SHELL_IDS], wall: '#8fd0ea', floor: '#e9d9b0' },
  { wing: 'snow', x0: 185.5, x1: 192, ids: [...FISH_IDS.filter((id) => FISH[id].water === 'ice'), ...CRYSTAL_IDS], wall: '#dfeefa', floor: '#b9d3ea' },
  { wing: 'island', x0: 192, x1: 198.5, ids: SEA_IDS, wall: '#ffd9b8', floor: '#5fc3c0' },
];

export interface Stand extends Point {
  id: FindId;
  /** On the low step near the viewer, instead of along the back wall. */
  front: boolean;
}
const ROW = { back: -2.05, front: 2.6 };
/** The step in front begins here. */
export const STEP_Z = 1.85;
/** Every find has its own place: half of them along the back wall, half on the step in front. */
export const STANDS: Stand[] = MUSEUM_ROOMS.flatMap(({ x0, x1, ids }) => {
  const row = Math.ceil(ids.length / 2);
  return ids.map((id, i) => ({ id, front: i >= row, x: x0 + 0.7 + ((i % row) + 0.5) * ((x1 - x0 - 1.4) / row), z: i < row ? ROW.back : ROW.front }));
});

export const MUSEUM_DESK: Point = { x: 169.5, z: -1.7 };
export const DONATION_BOX: Point = { x: 167.2, z: -1.9 };

export const CLASSROOM = { x0: 215, x1: 227 };
/** In the classroom every game has its own corner. */
export const LESSON_SPOTS: Record<LessonId, Point> = {
  pairs: { x: 216.6, z: -1.6 }, counting: { x: 219.4, z: -2.3 }, next: { x: 224, z: -1.9 }, tune: { x: 226, z: -1.9 },
};
export const SCHOOL_DESK: Point = { x: 222.2, z: -1.6 };
/** Little tables, with a stool behind each. */
export const PUPIL_DESKS: Point[] = [217.6, 219.6, 222.7].map((x) => ({ x, z: 1.5 }));
export const PUPIL_SEAT: Point = { x: 219.6, z: 2.3 };

interface Box extends Point {
  w: number;
  d: number;
}
export interface Interior {
  x0: number;
  x1: number;
  door: Point;
  mat: Point;
  /** Where somebody who comes in stands, with their back to the mat. */
  entrance: Point;
  /** Where whoever runs the place welcomes visitors. */
  post: Point;
  /** Villagers walk to the side only along this line, which is always clear. */
  aisle: number;
  boxes: Box[];
}
const walls: Box[] = MUSEUM_ROOMS.slice(1).flatMap(({ x0: x }) => [[BACK, GAP.z - GAP.half], [GAP.z + GAP.half, FRONT]].map(([from, to]) => ({ x, z: (from! + to!) / 2, w: WALL, d: to! - from! })));

export const INTERIORS: Record<InteriorId, Interior> = {
  museum: {
    x0: 150, x1: 198.5, door: PLACES.museum, mat: { x: 169.5, z: 3.05 }, entrance: { x: 169.5, z: 1.75 }, post: { x: 171.5, z: -1.6 }, aisle: GAP.z,
    boxes: [
      ...walls,
      ...STANDS.filter((s) => !s.front).map(({ x, z }) => ({ x, z, w: 0.84, d: 0.7 })),
      ...MUSEUM_ROOMS.filter((r) => r.ids.length > 0).map(({ x0, x1 }) => ({ x: (x0 + x1) / 2, z: (STEP_Z + FRONT) / 2, w: x1 - x0, d: FRONT - STEP_Z })),
      { ...MUSEUM_DESK, w: 2.2, d: 0.7 },
      { ...DONATION_BOX, w: 0.7, d: 0.6 },
    ],
  },
  school: {
    ...CLASSROOM, door: PLACES.school, mat: { x: 225.3, z: 3.05 }, entrance: { x: 225.3, z: 1.75 }, post: { x: 221.1, z: -1.5 }, aisle: 2.3,
    boxes: [
      { ...LESSON_SPOTS.pairs, w: 1.5, d: 0.9 },
      { ...LESSON_SPOTS.counting, w: 2.4, d: 0.3 },
      { ...LESSON_SPOTS.next, w: 1.6, d: 0.6 },
      { ...LESSON_SPOTS.tune, w: 1.5, d: 0.6 },
      { ...SCHOOL_DESK, w: 1.2, d: 0.7 },
      ...PUPIL_DESKS.map((desk) => ({ ...desk, w: 0.9, d: 0.55 })),
    ],
  },
};
export const INTERIOR_IDS = Object.keys(INTERIORS) as InteriorId[];
