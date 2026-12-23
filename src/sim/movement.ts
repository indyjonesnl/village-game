import { BOUND, OBSTACLES, type Obstacle, type Point } from '../data/layout';

export const PLAYER_RADIUS = 0.4;
const TOUCH = 1e-6;

/** The push needed to move a circle out of an obstacle, or null when they do not overlap. */
function pushOut(o: Obstacle, x: number, z: number, radius: number): Point | null {
  if (o.kind === 'circle') {
    const dx = x - o.x;
    const dz = z - o.z;
    const distance = Math.hypot(dx, dz);
    const depth = o.r + radius - distance;
    if (depth <= TOUCH) return null;
    return distance === 0 ? { x: depth, z: 0 } : { x: (dx / distance) * depth, z: (dz / distance) * depth };
  }
  const nearestX = Math.max(o.x - o.w / 2, Math.min(x, o.x + o.w / 2));
  const nearestZ = Math.max(o.z - o.d / 2, Math.min(z, o.z + o.d / 2));
  const dx = x - nearestX;
  const dz = z - nearestZ;
  const distance = Math.hypot(dx, dz);
  if (distance > 0) {
    const depth = radius - distance;
    return depth <= TOUCH ? null : { x: (dx / distance) * depth, z: (dz / distance) * depth };
  }
  // The centre is inside the box: leave through the nearest side.
  const toX = (x < o.x ? -1 : 1) * (o.w / 2 + radius) + o.x - x;
  const toZ = (z < o.z ? -1 : 1) * (o.d / 2 + radius) + o.z - z;
  return Math.abs(toX) < Math.abs(toZ) ? { x: toX, z: 0 } : { x: 0, z: toZ };
}

export function isFree(x: number, z: number, radius: number): boolean {
  const limit = BOUND - radius + TOUCH;
  return Math.abs(x) <= limit && Math.abs(z) <= limit && OBSTACLES.every((o) => !pushOut(o, x, z, radius));
}

/** Moves a circle, sliding along whatever it touches. Never ends inside an obstacle. */
export function moveCircle(x: number, z: number, dx: number, dz: number, radius: number): Point {
  const limit = BOUND - radius;
  const clamp = (value: number) => Math.max(-limit, Math.min(limit, value));
  let next = { x: clamp(x + dx), z: clamp(z + dz) };
  for (let pass = 0; pass < 4; pass++) {
    let touched = false;
    for (const obstacle of OBSTACLES) {
      const push = pushOut(obstacle, next.x, next.z, radius);
      if (!push) continue;
      touched = true;
      next = { x: clamp(next.x + push.x), z: clamp(next.z + push.z) };
    }
    if (!touched) return next;
  }
  return isFree(next.x, next.z, radius) ? next : { x, z };
}
