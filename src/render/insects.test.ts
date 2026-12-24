import { expect, test } from 'vitest';
import { INSECT_IDS } from '../data/finds';
import { createWorld } from '../sim/world';
import { InsectView } from './insects';

test('every insect has its own shape, and only those that are there are drawn', () => {
  const view = new InsectView();
  const world = createWorld(1);
  view.update(world, 0, 0.05);
  expect(view.drawn).toEqual([]);
  world.insects = INSECT_IDS.map((kind, i) => ({ id: i + 1, kind, x: -190 + i, z: 0, toX: -190 + i, toZ: 0, rest: 10, misses: 0 }));
  view.update(world, 1, 0.05);
  expect(view.drawn).toEqual(INSECT_IDS);
  world.insects = [];
  view.update(world, 2, 0.05);
  expect(view.drawn).toEqual([]);
});
