import { expect, test } from 'vitest';
import { step } from '../sim/step';
import { testAvatar } from '../sim/testing';
import { HOUR } from '../sim/time';
import { createWorld } from '../sim/world';
import { FlowerView } from './flowers';

test('flowers: buds until they bloom, and butterflies only by day', () => {
  const world = createWorld(1);
  step(world, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  const flower = { gx: 4, gz: 17, wet: false, tries: 0 };
  world.flowers = [{ ...flower, kind: 'redFlower', bloom: true }, { ...flower, gx: 5, kind: 'rainbowFlower', bloom: true }, { ...flower, gx: 6, kind: 'blueFlower', bloom: false }];
  world.clock = 12 * HOUR;
  const view = new FlowerView();
  view.update(world, 1);
  expect(view.counts).toEqual({ stalks: 3, blooms: 1, rainbows: 1, buds: 1, butterflies: 1 });
  world.clock = 23 * HOUR;
  view.update(world, 1);
  expect(view.counts.butterflies).toBe(0);
});
