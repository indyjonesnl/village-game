import { BEACH_X } from '../data/beach';
import { FARM_X, FARMHOUSE_X } from '../data/farms';
import { FOREST_X } from '../data/forest';
import { INDOOR_X } from '../data/house';
import { INTERIOR_X, type InteriorId } from '../data/interiors';
import { ISLAND_X, REEF_X } from '../data/island';
import { CAVE_X, MOUNTAIN_X } from '../data/mountains';
import { SLEDGE_X, SNOW_X } from '../data/snow';

/** Places far apart on one map; each half of the screen shows one of them. */
export type Region = 'village' | 'house' | 'beach' | 'forest' | 'mountains' | 'cave' | 'snow' | 'sledge' | 'island' | 'reef' | 'farms' | 'farmhouse' | InteriorId;

const INSIDES = (Object.entries(INTERIOR_X) as [InteriorId, number][]).reverse();

export const regionOf = (x: number): Region => (x > FARMHOUSE_X ? 'farmhouse' : x > FARM_X ? 'farms' : x > INTERIOR_X.museum ? INSIDES.find(([, from]) => x > from)![0] : x > INDOOR_X ? 'house' : x < REEF_X ? 'reef' : x < ISLAND_X ? 'island' : x < SLEDGE_X ? 'sledge' : x < SNOW_X ? 'snow' : x < CAVE_X ? 'cave' : x < MOUNTAIN_X ? 'mountains' : x < FOREST_X ? 'forest' : x < BEACH_X ? 'beach' : 'village');
/** In the family house, or in one of the farmhouses. */
export const isIndoors = (x: number): boolean => regionOf(x) === 'house' || regionOf(x) === 'farmhouse';
export const isBeach = (x: number): boolean => regionOf(x) === 'beach';
export const isForest = (x: number): boolean => regionOf(x) === 'forest';
