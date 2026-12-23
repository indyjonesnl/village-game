import type { AnimalKind, CropId, GoodId } from '../sim/types';

export interface AnimalInfo {
  price: number;
  /** What it gives, and after how many mornings. */
  good: { id: GoodId; mornings: number } | null;
  favourite: CropId;
}

export const ANIMALS: Record<AnimalKind, AnimalInfo> = {
  chicken: { price: 100, good: { id: 'egg', mornings: 1 }, favourite: 'sunflower' },
  bunny: { price: 200, good: { id: 'wool', mornings: 2 }, favourite: 'carrot' },
  capybara: { price: 600, good: null, favourite: 'watermelon' },
};
export const ANIMAL_KINDS = Object.keys(ANIMALS) as AnimalKind[];

export const GOODS: Record<GoodId, { sellPrice: number }> = { egg: { sellPrice: 30 }, wool: { sellPrice: 70 } };
export const GOOD_IDS = Object.keys(GOODS) as GoodId[];

export const MAX_ANIMALS = 12;
/** Goods on the grass; more wait inside the animal. */
export const MAX_GOODS = 60;
export const ANIMAL_COLORS = 3;
/** All colours of the rainbow, for the best friends of the animal store. */
export const RAINBOW = ANIMAL_COLORS;
export const FENCE_PRICE = 5;
export const MAX_FENCES = 200;

/** Chances for golden goods. Care only ever adds to them. */
export const LUCK = { always: 0.1, petted: 0.1, fed: 0.15, favourite: 0.3, capybara: 0.25, fedCapybara: 0.2 };

export const ANIMAL_NAMES = [
  'Pip', 'Mochi', 'Button', 'Waffle', 'Poppy', 'Bean', 'Noodle', 'Clover', 'Biscuit', 'Daisy', 'Pebble', 'Toffee',
  'Bubbles', 'Peanut', 'Honey', 'Muffin', 'Sunny', 'Cookie', 'Pumpkin', 'Dot', 'Fluff', 'Ginger', 'Olive', 'Pickle',
  'Berry', 'Cocoa', 'Maple', 'Pudding', 'Socks', 'Twig',
];
