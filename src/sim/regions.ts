import { BEACH_X } from '../data/beach';
import { FOREST_X } from '../data/forest';
import { INDOOR_X } from '../data/house';
import { CAVE_X, MOUNTAIN_X } from '../data/mountains';

/** Places far apart on one map; each half of the screen shows one of them. */
export type Region = 'village' | 'house' | 'beach' | 'forest' | 'mountains' | 'cave';

export const regionOf = (x: number): Region => (x > INDOOR_X ? 'house' : x < CAVE_X ? 'cave' : x < MOUNTAIN_X ? 'mountains' : x < FOREST_X ? 'forest' : x < BEACH_X ? 'beach' : 'village');
export const isIndoors = (x: number): boolean => regionOf(x) === 'house';
export const isBeach = (x: number): boolean => regionOf(x) === 'beach';
export const isForest = (x: number): boolean => regionOf(x) === 'forest';
