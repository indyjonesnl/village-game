import type { AnimalKind, FishId, IdeaId, ProductId } from '../sim/types';
import { FISH, FISH_IDS } from './finds';
import type { Point } from './layout';

/** Days of feeding until a wild animal comes along. */
export const TRUST = 3;
export type WildKind = Extract<AnimalKind, 'penguin' | 'fox' | 'parrot' | 'turtle'>;
/** Where they live and since which idea, what they eat (cheapest first), and what they show when there is none. */
export const WILD: Record<WildKind, { idea: IdeaId; home: Point; food: ProductId[]; wish: ProductId }> = {
  penguin: { idea: 'cableCar', home: { x: -535, z: 1 }, food: [...FISH_IDS].sort((a: FishId, b: FishId) => FISH[a].sellPrice - FISH[b].sellPrice), wish: 'perch' },
  fox: { idea: 'cableCar', home: { x: -527.5, z: -7 }, food: ['berries'], wish: 'berries' },
  parrot: { idea: 'boat', home: { x: -740, z: -3 }, food: ['coconut'], wish: 'coconut' },
  turtle: { idea: 'boat', home: { x: -750, z: 2.5 }, food: ['banana'], wish: 'banana' },
};
export const WILD_KINDS = Object.keys(WILD) as WildKind[];
export const isWild = (kind: AnimalKind): kind is WildKind => kind in WILD;
