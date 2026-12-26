import type { BouquetId, FlowerId } from '../sim/types';

/** From plain to precious. */
export const FLOWERS: Record<FlowerId, { sellPrice: number; color: string }> = {
  redFlower: { sellPrice: 4, color: '#e63946' },
  yellowFlower: { sellPrice: 4, color: '#ffd02e' },
  blueFlower: { sellPrice: 4, color: '#3f8efc' },
  orangeFlower: { sellPrice: 8, color: '#ff8c2e' },
  purpleFlower: { sellPrice: 8, color: '#9b5de5' },
  greenFlower: { sellPrice: 8, color: '#38b36b' },
  rainbowFlower: { sellPrice: 25, color: '#ff8fd0' },
};
export const FLOWER_IDS = Object.keys(FLOWERS) as FlowerId[];
/** The only colours for sale; the others come from mixing, as with paint. */
export const BASIC_FLOWERS: FlowerId[] = ['redFlower', 'yellowFlower', 'blueFlower'];
export const FLOWER_PRICE = 10;
export const MIXES: { from: [FlowerId, FlowerId]; to: FlowerId }[] = [
  { from: ['redFlower', 'yellowFlower'], to: 'orangeFlower' },
  { from: ['redFlower', 'blueFlower'], to: 'purpleFlower' },
  { from: ['yellowFlower', 'blueFlower'], to: 'greenFlower' },
];
export const RAINBOW_FROM: FlowerId[] = ['orangeFlower', 'purpleFlower', 'greenFlower'];
/** Chance of a new colour in one morning, and after how many disappointing mornings it is certain. */
export const MIXING = { dry: 0.35, wet: 0.75, patience: 2 };
export const MAX_FLOWERS = 160;

export const BOUQUETS: Record<BouquetId, { sellPrice: number }> = { bouquet: { sellPrice: 30 }, fineBouquet: { sellPrice: 60 } };
export const BOUQUET_IDS = Object.keys(BOUQUETS) as BouquetId[];
export const BOUQUET_SIZE = 3;
