import { expect, test } from 'vitest';
import type { GameEvent } from '../sim/step';
import { testAvatar } from '../sim/testing';
import { step } from '../sim/step';
import { createWorld } from '../sim/world';
import { Effects } from './effects';

function setup() {
  const world = createWorld(1);
  step(world, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  const effects = new Effects();
  return { effects, fire: (event: GameEvent) => effects.onEvent(event, world) };
}

test('more coins, bigger shower, but never more than 40', () => {
  const count = (coins: number) => {
    const { effects, fire } = setup();
    fire({ type: 'sold', slot: 0, coins });
    return effects.count;
  };
  expect(count(5)).toBeGreaterThan(0);
  expect(count(60)).toBeGreaterThan(count(5));
  expect(count(100_000)).toBe(40);
});

test('gold bursts more than an ordinary harvest', () => {
  const count = (golden: boolean) => {
    const { effects, fire } = setup();
    fire({ type: 'harvested', slot: 0, tile: 0, crop: 'carrot', golden, extra: false });
    return effects.count;
  };
  expect(count(true)).toBeGreaterThan(count(false) * 1.5);
});

test('a rocket rises first and then opens into a flower of its colour', () => {
  const { effects, fire } = setup();
  fire({ type: 'rocket', slot: 0, color: 0 });
  for (let t = 0; t < 0.5; t += 0.05) effects.update(0.05);
  const rising = effects.count;
  for (let t = 0; t < 0.7; t += 0.05) effects.update(0.05);
  expect(effects.count).toBeGreaterThan(rising + 40);
  for (let t = 0; t < 6; t += 0.05) effects.update(0.05);
  expect(effects.count).toBe(0);
});

test('everything fades away, and a storm of events stays within its limit', () => {
  const { effects, fire } = setup();
  for (let i = 0; i < 100; i++) {
    fire({ type: 'villagerArrived', id: 'newcomer' });
    fire({ type: 'sold', slot: 0, coins: 500 });
    fire({ type: 'rocket', slot: 0, color: 1 });
  }
  expect(effects.count).toBeLessThanOrEqual(600);
  for (let t = 0; t < 12; t += 0.05) effects.update(0.05);
  expect(effects.count).toBe(0);
});
