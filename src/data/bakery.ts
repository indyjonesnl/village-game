import type { BakeId, ProductId } from '../sim/types';

export interface Recipe {
  needs: Partial<Record<ProductId, number>>;
  /** Hours in the oven; one hour is 25 real seconds. */
  hours: number;
  sellPrice: number;
}

/** Everything is worth more baked, and golden ingredients make it golden. */
export const RECIPES: Record<BakeId, Recipe> = {
  bread: { needs: { wheat: 3 }, hours: 4, sellPrice: 80 },
  cookies: { needs: { wheat: 2, sunflower: 2 }, hours: 4, sellPrice: 90 },
  carrotCake: { needs: { wheat: 2, carrot: 3, egg: 1 }, hours: 6, sellPrice: 130 },
  strawberryTart: { needs: { wheat: 2, strawberry: 3, egg: 1 }, hours: 6, sellPrice: 210 },
  pizza: { needs: { wheat: 2, tomato: 3 }, hours: 6, sellPrice: 230 },
  pumpkinPie: { needs: { wheat: 2, pumpkin: 1, egg: 1 }, hours: 8, sellPrice: 200 },
  forestPie: { needs: { wheat: 2, mushroom: 2, berries: 2 }, hours: 6, sellPrice: 160 },
  tropicalCake: { needs: { wheat: 2, pineapple: 1, coconut: 1, banana: 1 }, hours: 8, sellPrice: 300 },
};
export const BAKE_IDS = Object.keys(RECIPES) as BakeId[];
export const MAX_OVENS = 3;
