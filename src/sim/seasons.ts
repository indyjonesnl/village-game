import { SEASON_DAYS, SEASON_IDS, SEASONS } from '../data/seasons';
import type { CropId, SeasonId, World } from './types';

type Dated = Pick<World, 'calendar'>;

export const seasonOf = ({ calendar }: Dated): SeasonId => SEASON_IDS[Math.floor(calendar / SEASON_DAYS) % SEASON_IDS.length]!;

/** 0 on the first day of a season. */
export const seasonDay = ({ calendar }: Dated): number => calendar % SEASON_DAYS;

/** Each season ends with a festival, from morning to morning. */
export const festivalOf = (world: Dated): SeasonId | null => (seasonDay(world) === SEASON_DAYS - 1 ? seasonOf(world) : null);

export const inSeason = (world: Dated, crop: CropId): boolean => SEASONS[seasonOf(world)].crops.includes(crop);

/** Whether this village has ever seen a season. */
export const hasBeen = ({ calendar }: Dated, season: SeasonId): boolean => calendar >= SEASON_IDS.indexOf(season) * SEASON_DAYS;
