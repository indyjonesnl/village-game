import type { Deeds, IdeaId } from '../sim/types';

export interface Idea {
  id: IdeaId;
  needs: IdeaId | null;
  deed: keyof Deeds;
  count: number;
  coins: number;
}

/** The Idea Tree. Add rows here to let it grow. */
export const IDEAS: Idea[] = [
  { id: 'sunflower', needs: null, deed: 'harvest', count: 3, coins: 0 },
  { id: 'bigCan', needs: null, deed: 'water', count: 15, coins: 40 },
  { id: 'strawberry', needs: 'sunflower', deed: 'harvest', count: 8, coins: 40 },
  { id: 'bigField', needs: 'sunflower', deed: 'harvest', count: 12, coins: 60 },
  { id: 'wideField', needs: 'bigField', deed: 'harvest', count: 40, coins: 200 },
  { id: 'hugeField', needs: 'wideField', deed: 'harvest', count: 80, coins: 400 },
  { id: 'seedBag', needs: 'bigCan', deed: 'plant', count: 20, coins: 50 },
  { id: 'tomato', needs: 'strawberry', deed: 'harvest', count: 25, coins: 80 },
  { id: 'pumpkin', needs: 'strawberry', deed: 'harvestStrawberry', count: 5, coins: 100 },
  { id: 'watermelon', needs: 'pumpkin', deed: 'harvestPumpkin', count: 5, coins: 150 },
  { id: 'sprinkler', needs: 'bigCan', deed: 'water', count: 40, coins: 120 },
  { id: 'bakery', needs: 'sprinkler', deed: 'hearts', count: 6, coins: 300 },
  { id: 'leftRoom', needs: 'bigField', deed: 'cosy', count: 8, coins: 250 },
  { id: 'rightRoom', needs: 'leftRoom', deed: 'cosy', count: 16, coins: 500 },
  { id: 'beachPath', needs: 'strawberry', deed: 'harvest', count: 20, coins: 150 },
  { id: 'museum', needs: 'beachPath', deed: 'finds', count: 6, coins: 400 },
  { id: 'flowerShop', needs: 'strawberry', deed: 'cosy', count: 5, coins: 200 },
  { id: 'school', needs: 'bakery', deed: 'hearts', count: 10, coins: 400 },
  { id: 'forestPath', needs: 'bigField', deed: 'plant', count: 40, coins: 200 },
  { id: 'mountainPath', needs: 'forestPath', deed: 'insects', count: 6, coins: 400 },
  { id: 'workshop', needs: 'mountainPath', deed: 'materials', count: 10, coins: 300 },
  { id: 'crystalHall', needs: 'mountainPath', deed: 'materials', count: 25, coins: 400 },
  { id: 'ancientHall', needs: 'crystalHall', deed: 'materials', count: 50, coins: 600 },
  { id: 'cableCar', needs: 'mountainPath', deed: 'materials', count: 30, coins: 500 },
  { id: 'boat', needs: 'museum', deed: 'finds', count: 15, coins: 500 },
];

export const SPRINKLER_PRICE = 40;
