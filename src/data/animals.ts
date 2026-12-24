import type { AnimalKind, FlowerId, GoodId, ProductId } from '../sim/types';
import { SHELL_IDS } from './finds';
import { BASIC_FLOWERS } from './flowers';
import { WILD } from './wild';

export interface AnimalInfo {
  /** 0 for animals that cannot be bought, only won over. */
  price: number;
  /** What it gives, one of these after so many mornings. */
  good: { ids: (ProductId | FlowerId)[]; mornings: number } | null;
  favourites: ProductId[];
}

export const ANIMALS: Record<AnimalKind, AnimalInfo> = {
  chicken: { price: 100, good: { ids: ['egg'], mornings: 1 }, favourites: ['sunflower'] },
  bunny: { price: 200, good: { ids: ['wool'], mornings: 2 }, favourites: ['carrot'] },
  capybara: { price: 600, good: null, favourites: ['watermelon'] },
  penguin: { price: 0, good: { ids: WILD.penguin.food, mornings: 2 }, favourites: WILD.penguin.food },
  fox: { price: 0, good: { ids: ['berries', 'wood'], mornings: 2 }, favourites: WILD.fox.food },
  parrot: { price: 0, good: { ids: [...BASIC_FLOWERS], mornings: 2 }, favourites: WILD.parrot.food },
  turtle: { price: 0, good: { ids: SHELL_IDS, mornings: 2 }, favourites: WILD.turtle.food },
};
export const ANIMAL_KINDS = Object.keys(ANIMALS) as AnimalKind[];
export const STORE_KINDS = ANIMAL_KINDS.filter((kind) => ANIMALS[kind].price > 0);

export const GOODS: Record<GoodId, { sellPrice: number }> = { egg: { sellPrice: 30 }, wool: { sellPrice: 70 } };
export const GOOD_IDS = Object.keys(GOODS) as GoodId[];

export const MAX_ANIMALS = 16;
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
