import { expect, test } from 'vitest';
import { buy, sellBack, sellBasket, shopItems } from './economy';
import { createWorld } from './world';

test('selling pays the listed price and three times that for golden', () => {
  const w = createWorld(1);
  w.basket.carrot = { normal: 2, golden: 1 };
  expect(sellBasket(w)).toBe(25);
  expect(w.coins).toBe(25);
  expect(w.basket.carrot).toEqual({ normal: 0, golden: 0 });
});

test('selling an empty basket earns nothing', () => {
  expect(sellBasket(createWorld(1))).toBe(0);
});

test('the shop only sells what ideas unlocked', () => {
  const w = createWorld(1);
  expect(shopItems(w)).toEqual([]);
  w.ideas = ['sunflower', 'sprinkler'];
  expect(shopItems(w)).toEqual(['sunflower', 'sprinkler']);
  w.coins = 100;
  expect(buy(w, 'pumpkin')).toBe(false);
  expect(w.coins).toBe(100);
});

test('buying and giving back returns exactly the same coins', () => {
  const w = createWorld(1);
  w.ideas = ['sunflower', 'strawberry', 'tomato', 'pumpkin', 'watermelon', 'sprinkler'];
  w.coins = 100;
  for (const item of shopItems(w)) {
    expect(buy(w, item)).toBe(true);
    expect(w.coins).toBeLessThan(100);
    expect(sellBack(w, item)).toBe(true);
    expect(w.coins).toBe(100);
    expect(sellBack(w, item)).toBe(false);
  }
});

test('too few coins changes nothing', () => {
  const w = createWorld(1);
  w.ideas = ['sprinkler'];
  w.coins = 39;
  expect(buy(w, 'sprinkler')).toBe(false);
  expect([w.coins, w.sprinklers]).toEqual([39, 0]);
});
