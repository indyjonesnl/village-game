import { expect, test } from 'vitest';
import { CROP_IDS } from '../data/crops';
import { ripeAt } from '../sim/farming';
import { createWorld } from '../sim/world';
import { cropShape, FieldView } from './crops';

test('every crop looks different at every later stage and fits on its tile', () => {
  const seen = new Set<string>();
  for (const id of CROP_IDS)
    for (let stage = 1; stage < 4; stage++) {
      const shape = cropShape(id, stage);
      shape.computeBoundingBox();
      const { min, max } = shape.boundingBox!;
      expect(Math.max(max.x, max.z, -min.x, -min.z), id).toBeLessThan(0.75);
      expect(min.y, id).toBeGreaterThan(-0.25);
      const p = shape.getAttribute('position');
      seen.add(`${p.count}:${[...p.array].reduce((sum, v) => sum + Math.abs(v), 0).toFixed(3)}`);
    }
  expect(seen.size).toBe(CROP_IDS.length * 3);
});

test('a field with every crop, ripe or not, can be shown', () => {
  const world = createWorld(1);
  world.tiles.forEach((tile, i) => {
    const id = CROP_IDS[i % CROP_IDS.length]!;
    tile.crop = { id, growth: i < 6 ? 0 : ripeAt(id), wetGrowth: 0 };
  });
  new FieldView().update(world, 1);
});
