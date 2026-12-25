import { expect, test } from 'vitest';
import { BOUND, LAMPS, OBSTACLES, PATH_WIDTH, PLACES, SPOTS, TILE, tileCenter } from '../data/layout';
import { isFree, moveCircle, PLAYER_RADIUS } from './movement';
import { nextRandom } from './rng';
import { findTarget } from './targeting';
import { createWorld, FIELD_IDEAS, fieldFor } from './world';
import { step } from './step';
import { mine, testAvatar } from './testing';

/** Half-metre cells a player can walk to from the first spawn point. */
function reachable(): Set<string> {
  const key = (x: number, z: number) => `${x},${z}`;
  const start = { x: Math.round(PLACES.spawn0.x * 2) / 2, z: Math.round(PLACES.spawn0.z * 2) / 2 };
  const seen = new Set([key(start.x, start.z)]);
  const queue = [start];
  for (let cell = queue.pop(); cell; cell = queue.pop()) {
    for (const [dx, dz] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]] as const) {
      const next = { x: cell.x + dx, z: cell.z + dz };
      if (seen.has(key(next.x, next.z)) || !isFree(next.x, next.z, PLAYER_RADIUS)) continue;
      seen.add(key(next.x, next.z));
      queue.push(next);
    }
  }
  return seen;
}

test('random walking never ends inside something or outside the village', () => {
  const w = createWorld(3);
  let { x, z } = PLACES.spawn0;
  for (let i = 0; i < 10000; i++) {
    const angle = Math.floor(i / 40) * 2.4 + nextRandom(w);
    ({ x, z } = moveCircle(x, z, Math.sin(angle) * 0.2, Math.cos(angle) * 0.2, PLAYER_RADIUS));
    expect(isFree(x, z, PLAYER_RADIUS)).toBe(true);
  }
});

test('nobody can get stuck: every free cell connects to the start', () => {
  const seen = reachable();
  const cut: string[] = [];
  for (let x = -BOUND; x <= BOUND; x += 0.5)
    for (let z = -BOUND; z <= BOUND; z += 0.5)
      if (isFree(x, z, PLAYER_RADIUS) && !seen.has(`${x},${z}`)) cut.push(`${x},${z}`);
  expect(cut).toEqual([]);
});

test('paths and lamps stay clear of the largest field', () => {
  const half = TILE / 2;
  const gap = (x: number, z: number) =>
    Math.min(...fieldFor(FIELD_IDEAS).map(tileCenter).map((c) => Math.hypot(Math.max(0, Math.abs(x - c.x) - half), Math.max(0, Math.abs(z - c.z) - half))));
  SPOTS.forEach((from, i) => {
    for (const n of from.next)
      for (let t = 0; t <= 1; t += 0.02) {
        const [x, z] = [from.x + (SPOTS[n]!.x - from.x) * t, from.z + (SPOTS[n]!.z - from.z) * t];
        expect(gap(x, z), `path ${i}-${n}`).toBeGreaterThan(PATH_WIDTH / 2 + 0.2);
      }
  });
  for (const [x, z] of LAMPS) expect(gap(x, z), `lamp ${x},${z}`).toBeGreaterThan(0.4);
});

test('every place and all 48 tiles can be used from somewhere reachable', () => {
  const w = createWorld(1);
  w.tiles = fieldFor(FIELD_IDEAS);
  w.villagers = [];
  step(w, [{ type: 'join', slot: 0, avatar: testAvatar('a') }]);
  mine(w).basket.carrot.normal = 1;
  const p = w.players[0]!;
  const found = new Set<string>();
  for (const cell of reachable()) {
    [p.x, p.z] = cell.split(',').map(Number) as [number, number];
    for (let a = 0; a < 8; a++) {
      p.facing = (a * Math.PI) / 4;
      const t = findTarget(w, 0);
      if (t) found.add(t.kind === 'tile' ? `tile${t.index}` : t.kind);
    }
  }
  for (const kind of ['crate', 'enter', 'ideaTree', 'homeDoor', 'chest']) expect(found).toContain(kind);
  for (let i = 0; i < 48; i++) expect(found).toContain(`tile${i}`);
});

test('villager paths are clear and connected', () => {
  SPOTS.forEach((from, i) => {
    expect(from.next.length).toBeGreaterThan(0);
    for (const n of from.next) {
      const to = SPOTS[n]!;
      expect(to.next).toContain(i);
      for (let t = 0; t <= 1; t += 0.02)
        expect(isFree(from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t, 0.4), `${i}-${n}`).toBe(true);
    }
  });
});

test('the field itself is free of obstacles', () => {
  for (const tile of fieldFor(FIELD_IDEAS)) {
    const { x, z } = tileCenter(tile);
    expect(isFree(x, z, PLAYER_RADIUS)).toBe(true);
  }
  expect(OBSTACLES.length).toBeGreaterThan(5);
});
