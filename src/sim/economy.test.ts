import { mine } from './testing';
import { expect, test } from 'vitest';
import { basketCount, basketValue, buy, sellBack, sellBasket, sellOne, shopItems, nextValue } from './economy';
import { createWorld } from './world';

test('selling pays the listed price and three times that for golden', () => {
  const w = createWorld(1);
  mine(w).basket.carrot = { normal: 2, golden: 1 };
  expect(sellBasket(mine(w))).toBe(25);
  expect(mine(w).coins).toBe(25);
  expect(mine(w).basket.carrot).toEqual({ normal: 0, golden: 0 });
});

test('selling one takes just that one, ordinary before golden, and leaves the rest', () => {
  const w = createWorld(1);
  mine(w).basket.carrot = { normal: 1, golden: 1 };
  mine(w).basket.strawberry = { normal: 3, golden: 0 };
  expect(basketValue(mine(w))).toBe(5 + 15 + 75);
  expect([sellOne(mine(w), 'carrot'), sellOne(mine(w), 'carrot'), sellOne(mine(w), 'carrot')]).toEqual([5, 15, 0]);
  expect(mine(w).basket.strawberry.normal).toBe(3);
  expect([mine(w).coins, basketCount(mine(w))]).toEqual([20, 3]);
});

test('a sold-out crop shows its ordinary price', () => {
  const w = createWorld(1);
  expect(nextValue(mine(w), 'carrot')).toBe(5);
  mine(w).basket.carrot.golden = 1;
  expect(nextValue(mine(w), 'carrot')).toBe(15);
});

test('selling an empty basket earns nothing', () => {
  expect(sellBasket(createWorld(1).chest)).toBe(0);
});

test('the shop only sells what ideas unlocked', () => {
  const w = createWorld(1);
  expect(shopItems(w)).toEqual([]);
  w.ideas = ['sunflower', 'sprinkler'];
  expect(shopItems(w)).toEqual(['sunflower', 'sprinkler']);
  mine(w).coins = 100;
  expect(buy(w, mine(w), 'pumpkin')).toBe(false);
  expect(mine(w).coins).toBe(100);
});

test('buying and giving back returns exactly the same coins', () => {
  const w = createWorld(1);
  w.ideas = ['sunflower', 'strawberry', 'tomato', 'pumpkin', 'watermelon', 'sprinkler'];
  mine(w).coins = 100;
  for (const item of shopItems(w)) {
    expect(buy(w, mine(w), item)).toBe(true);
    expect(mine(w).coins).toBeLessThan(100);
    expect(sellBack(mine(w), item)).toBe(true);
    expect(mine(w).coins).toBe(100);
    expect(sellBack(mine(w), item)).toBe(false);
  }
});

test('too few coins changes nothing', () => {
  const w = createWorld(1);
  w.ideas = ['sprinkler'];
  mine(w).coins = 39;
  expect(buy(w, mine(w), 'sprinkler')).toBe(false);
  expect([mine(w).coins, mine(w).sprinklers]).toEqual([39, 0]);
});
