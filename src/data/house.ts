import type { IdeaId } from '../sim/types';
import type { Point } from './layout';

/** The rooms lie far beyond the village on the same map; everything past this line is indoors. */
export const INDOOR_X = 60;
/** Every room is as deep; the front side is open, like a doll's house. */
export const ROOM_BACK = -2.5;
export const ROOM_FRONT = 3.5;

export interface Room {
  x0: number;
  x1: number;
  /** The idea that opens this room. */
  idea: IdeaId | null;
  /** Where its furniture catalogue stands. */
  catalog: Point;
  /** The middle of the glass in the back wall. */
  pane: number;
}
export const ROOMS: Room[] = [
  { x0: 95.5, x1: 104.5, idea: null, catalog: { x: 103.7, z: -2.15 }, pane: 101 },
  { x0: 88.5, x1: 95.5, idea: 'leftRoom', catalog: { x: 89.3, z: -2.15 }, pane: 92 },
  { x0: 104.5, x1: 111.5, idea: 'rightRoom', catalog: { x: 110.7, z: -2.15 }, pane: 108 },
];
/** The family house is dwelling 0. The farmhouses are the same inside, each further along the map. */
export const dwellingX = (dwelling: number): number => (dwelling === 0 ? 0 : 520 + 40 * dwelling);
export const dwellingAt = (x: number): number => (x > 620 ? Math.max(1, Math.min(4, Math.round((x - 620) / 40))) : 0);

/** Openings in the walls between the living room and the bedrooms. */
export const DOORWAYS = [{ x: 95.5, room: 1 }, { x: 104.5, room: 2 }];
export const DOORWAY_Z = 1;
export const DOORWAY_HALF = 0.9;
export const DOORMAT: Point = { x: 100, z: 3.05 };
export const BED = { x: 96.7, z: -1.5, w: 1.2, d: 1.8 };
export const WARDROBE = { x: 98.4, z: -2.15, w: 1.2, d: 0.6 };
/** Furniture that belongs to the house and stays where it is. */
export const FIXED = [BED, WARDROBE, ...ROOMS.map(({ catalog }) => ({ ...catalog, w: 1, d: 0.5 }))];

/** How many hearts a friend needs before dropping by. */
export const VISIT_HEARTS = 3;

export interface HomeStyle {
  price: number;
  base: string;
  /** The rest of a 64 by 64 picture that repeats. */
  art: string;
}
const dots = (color: string, r: number) => [[16, 16], [48, 48]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`).join('');
const twice = (shape: string) => `<g transform="translate(16 16)">${shape}</g><g transform="translate(48 48)">${shape}</g>`;
const planks = (dark: string) => `<path d="M0 0h64M0 16h64M0 32h64M0 48h64M20 0v16M50 16v16M12 32v16M40 48v16" stroke="${dark}" stroke-width="2" fill="none"/>`;

/** The first of each is there from the start. */
export const WALLPAPERS: HomeStyle[] = [
  { price: 0, base: '#fff0d2', art: '<path d="M0 0h16v64H0zM32 0h16v64H32z" fill="#fbe3b8"/>' },
  { price: 30, base: '#cdeaf7', art: twice('<path d="M-11 5a6 6 0 0 1 3-11 8 8 0 0 1 14-1 6 6 0 0 1 4 12z" fill="#fff"/>') },
  { price: 30, base: '#ffd9e4', art: twice('<path d="M0 9C-14-1-7-11 0-4 7-11 14-1 0 9z" fill="#ff8fab"/>') },
  { price: 40, base: '#d9f2cf', art: twice('<path d="M0 12V0" stroke="#5fb548" stroke-width="3"/><circle cy="-8" r="4" fill="#fff"/><circle cx="6" cy="-3" r="4" fill="#fff"/><circle cx="-6" cy="-3" r="4" fill="#fff"/><circle cx="4" cy="4" r="4" fill="#fff"/><circle cx="-4" cy="4" r="4" fill="#fff"/><circle cy="-2" r="4" fill="#ffc93c"/>') },
  { price: 40, base: '#3d4a80', art: twice('<path d="M0-10l3 7 7 .5-5.500 4.500 2 7.500L0 5.500l-6.500 4 2-7.500L-10-2.500-3-3z" fill="#ffe08a"/>') + '<circle cx="48" cy="14" r="2" fill="#fff"/><circle cx="14" cy="48" r="2" fill="#fff"/>' },
  { price: 50, base: '#ffffff', art: '<path d="M0 0h64v11H0z" fill="#ff9aa2"/><path d="M0 11h64v11H0z" fill="#ffd59a"/><path d="M0 22h64v11H0z" fill="#fff3a6"/><path d="M0 33h64v11H0z" fill="#b9eebb"/><path d="M0 44h64v10H0z" fill="#aee3f7"/><path d="M0 54h64v10H0z" fill="#d3bff0"/>' },
  { price: 50, base: '#e6dcf7', art: dots('#a98fdc', 8) },
  { price: 60, base: '#7ed0e8', art: '<path d="M0 20q16-12 32 0t32 0M0 52q16-12 32 0t32 0" stroke="#fff" stroke-width="4" fill="none"/><path d="M14 36c6-7 14-7 19 0-5 7-13 7-19 0zM10 31l6 5-6 5z" fill="#f58220"/>' },
];
export const FLOORS: HomeStyle[] = [
  { price: 0, base: '#d9a566', art: planks('#bd8748') },
  { price: 30, base: '#8f5f3a', art: planks('#70482a') },
  { price: 40, base: '#fff7ea', art: '<path d="M0 0h32v32H0zM32 32h32v32H32z" fill="#9fd3e6"/>' },
  { price: 40, base: '#f4a9b8', art: dots('#f7bcc8', 10) },
  { price: 50, base: '#8ed17a', art: '<path d="M8 20l3-8 3 8M40 14l3-8 3 8M24 48l3-8 3 8M50 56l3-8 3 8" stroke="#6bbb5b" stroke-width="3" fill="none"/><circle cx="48" cy="34" r="3" fill="#fff"/><circle cx="12" cy="44" r="3" fill="#ffe08a"/>' },
  { price: 60, base: '#4a5a96', art: '<path d="M0 0h32v32H0zM32 32h32v32H32z" fill="#5b6db0"/>' + dots('#ffe08a', 3) },
];
export const STYLES = { wall: WALLPAPERS, floor: FLOORS };

/** One repeating square of a wallpaper or floor. */
export const stylePicture = ({ base, art }: HomeStyle, repeat = 1): string => {
  const size = 64 * repeat;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="256" height="256" aria-hidden="true"><rect width="${size}" height="${size}" fill="${base}"/>${Array.from({ length: repeat * repeat }, (_, i) => `<g transform="translate(${(i % repeat) * 64} ${Math.floor(i / repeat) * 64})">${art}</g>`).join('')}</svg>`;
};
