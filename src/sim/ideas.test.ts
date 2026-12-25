import { buyIdea, mine } from './testing';
import { expect, test } from 'vitest';
import { IDEAS } from '../data/ideas';
import { plant } from './farming';
import { ideaStatus } from './ideas';
import { createWorld, fieldFor } from './world';

const statuses = (w: ReturnType<typeof createWorld>) =>
  Object.fromEntries(IDEAS.map((idea) => [idea.id, ideaStatus(w, idea.id)]));

test('the tree matches the design', () => {
  expect(IDEAS.map((i) => [i.id, i.needs, i.deed, i.count, i.coins])).toEqual([
    ['sunflower', null, 'harvest', 3, 0],
    ['bigCan', null, 'water', 15, 40],
    ['strawberry', 'sunflower', 'harvest', 8, 40],
    ['bigField', 'sunflower', 'harvest', 12, 60],
    ['wideField', 'bigField', 'harvest', 40, 200],
    ['hugeField', 'wideField', 'harvest', 80, 400],
    ['seedBag', 'bigCan', 'plant', 20, 50],
    ['tomato', 'strawberry', 'harvest', 25, 80],
    ['pumpkin', 'strawberry', 'harvestStrawberry', 5, 100],
    ['watermelon', 'pumpkin', 'harvestPumpkin', 5, 150],
    ['sprinkler', 'bigCan', 'water', 40, 120],
    ['bakery', 'sprinkler', 'hearts', 6, 300],
    ['leftRoom', 'bigField', 'cosy', 8, 250],
    ['rightRoom', 'leftRoom', 'cosy', 16, 500],
    ['beachPath', 'strawberry', 'harvest', 20, 150],
    ['museum', 'beachPath', 'finds', 6, 400],
    ['flowerShop', 'strawberry', 'cosy', 5, 200],
    ['school', 'bakery', 'hearts', 10, 400],
    ['forestPath', 'bigField', 'plant', 40, 200],
    ['mountainPath', 'forestPath', 'insects', 6, 400],
    ['workshop', 'mountainPath', 'materials', 10, 300],
    ['crystalHall', 'mountainPath', 'materials', 25, 400],
    ['ancientHall', 'crystalHall', 'materials', 50, 600],
    ['cableCar', 'mountainPath', 'materials', 30, 500],
    ['boat', 'museum', 'finds', 15, 500],
  ]);
});

test('a new village shows two ideas, their followers as silhouettes, and hides the rest', () => {
  expect(statuses(createWorld(1))).toEqual({
    sunflower: 'filling',
    bigCan: 'filling',
    strawberry: 'silhouette',
    bigField: 'silhouette',
    wideField: 'hidden',
    hugeField: 'hidden',
    seedBag: 'silhouette',
    sprinkler: 'silhouette',
    tomato: 'hidden',
    pumpkin: 'hidden',
    watermelon: 'hidden',
    bakery: 'hidden',
    leftRoom: 'hidden',
    rightRoom: 'hidden',
    beachPath: 'hidden',
    museum: 'hidden',
    flowerShop: 'hidden',
    school: 'hidden',
    forestPath: 'hidden',
    mountainPath: 'hidden',
    workshop: 'hidden',
    cableCar: 'hidden',
    boat: 'hidden',
    crystalHall: 'hidden',
    ancientHall: 'hidden',
  });
});

test('deeds count before an idea is visible', () => {
  const w = createWorld(1);
  w.deeds.water = 40;
  mine(w).coins = 40;
  expect(buyIdea(w, mine(w), 'bigCan')).toBe(true);
  expect(ideaStatus(w, 'sprinkler')).toBe('full');
});

test('an idea needs its deed, its predecessor and its coins', () => {
  const w = createWorld(1);
  mine(w).coins = 500;
  expect(buyIdea(w, mine(w), 'bigCan')).toBe(false);
  w.deeds.water = 40;
  expect(buyIdea(w, mine(w), 'sprinkler')).toBe(false);
  mine(w).coins = 39;
  expect(buyIdea(w, mine(w), 'bigCan')).toBe(false);
  expect([mine(w).coins, w.ideas]).toEqual([39, []]);
});

test('buying twice charges once', () => {
  const w = createWorld(1);
  w.deeds.water = 15;
  mine(w).coins = 100;
  expect(buyIdea(w, mine(w), 'bigCan')).toBe(true);
  expect(buyIdea(w, mine(w), 'bigCan')).toBe(false);
  expect([mine(w).coins, ideaStatus(w, 'bigCan')]).toEqual([60, 'owned']);
});

test('the bigger field adds 12 tiles and leaves crops alone', () => {
  const w = createWorld(1);
  plant(w, mine(w), 5, 'carrot');
  const before = structuredClone(w.tiles);
  w.ideas = ['sunflower'];
  w.deeds.harvest = 12;
  mine(w).coins = 60;
  expect(buyIdea(w, mine(w), 'bigField')).toBe(true);
  expect(w.tiles.slice(0, 12)).toEqual(before);
  expect(new Set(w.tiles.map((t) => `${t.gx},${t.gz}`)).size).toBe(24);
});

test('the field grows in three steps to 48 different tiles and keeps its crops', () => {
  const w = createWorld(1);
  w.ideas = ['sunflower'];
  mine(w).coins = 1000;
  w.deeds.harvest = 80;
  plant(w, mine(w), 5, 'carrot');
  const sizes = (['bigField', 'wideField', 'hugeField'] as const).map((id) => {
    expect(buyIdea(w, mine(w), id)).toBe(true);
    return w.tiles.length;
  });
  expect(sizes).toEqual([24, 36, 48]);
  expect(new Set(w.tiles.map((t) => `${t.gx},${t.gz}`)).size).toBe(48);
  expect(w.tiles[5]!.crop).not.toBeNull();
  expect(w.tiles.map(({ gx, gz }) => [gx, gz])).toEqual(fieldFor(w.ideas).map(({ gx, gz }) => [gx, gz]));
});

test('the sprinkler idea hands over one sprinkler', () => {
  const w = createWorld(1);
  w.ideas = ['bigCan'];
  w.deeds.water = 40;
  mine(w).coins = 120;
  buyIdea(w, mine(w), 'sprinkler');
  expect([mine(w).sprinklers, mine(w).coins]).toEqual([1, 0]);
});
