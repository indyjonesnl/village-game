import * as THREE from 'three';
import { expect, test } from 'vitest';
import { ORNAMENT_PLACES } from '../data/festivals';
import { step } from '../sim/step';
import { testAvatar } from '../sim/testing';
import { createWorld } from '../sim/world';
import { FestivalView } from './festivals';

function on(calendar: number) {
  const world = createWorld(1);
  world.calendar = calendar;
  step(world, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  const view = new FestivalView();
  const seen = () => {
    view.update(world, 1, false);
    let drawn = 0;
    view.group.traverseVisible((o) => {
      if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh && o.count === 0)) drawn++;
    });
    return drawn;
  };
  return { world, seen };
}

test('ordinary days cost nothing, flags hang a day early, and each festival has its own things', () => {
  expect(on(1).seen()).toBe(0);
  expect(on(3).seen()).toBe(1);
  for (const calendar of [4, 9, 14, 19]) expect(on(calendar).seen(), String(calendar)).toBeGreaterThan(1);
});

test('a full tree and all parcels can be drawn', () => {
  const { world, seen } = on(19);
  const before = seen();
  world.party.hung = Array.from({ length: ORNAMENT_PLACES }, (_, i) => i % 6);
  expect(seen()).toBeGreaterThan(before);
  world.party.opened = [world.players[0]!.avatarId];
  expect(seen()).toBeGreaterThan(1);
});
