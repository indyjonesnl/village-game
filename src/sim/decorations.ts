import { COSY_PRESENTS, DECORATIONS, MAX_DECORATIONS, SHOP_DECOS } from '../data/decorations';
import type { Point } from '../data/layout';
import { covers, halfSize, isGrass } from './ground';
import type { Decoration, DecoKind, Player, SeatRef, World } from './types';

const QUARTER = Math.PI / 2;

export const decoById = (world: World, id: number): Decoration | undefined => world.decorations.find((d) => d.id === id);

/** Where a piece would go: in front of the player, and looking at them. */
export function decoSpot(player: Player, kind: DecoKind): { gx: number; gz: number; turn: number } {
  const turn = (((Math.round((player.facing + Math.PI) / QUARTER) % 4) + 4) % 4);
  const reach = Math.max(1.1, DECORATIONS[kind].half[1] + 0.85);
  return { gx: Math.round(player.x + Math.sin(player.facing) * reach) + 0, gz: Math.round(player.z + Math.cos(player.facing) * reach) + 0, turn };
}

/** Whether the ground under a whole piece is open grass. */
export function onGrass(kind: DecoKind, gx: number, gz: number, turn: number): boolean {
  const [w, d] = halfSize({ kind, turn });
  return [-1, 0, 1].every((x) => [-1, 0, 1].every((z) => isGrass(gx + x * w, gz + z * d)));
}

export function canDecorate(world: World, kind: DecoKind, gx: number, gz: number, turn: number): boolean {
  if (world.decorations.length >= MAX_DECORATIONS || !onGrass(kind, gx, gz, turn)) return false;
  const [w, d] = halfSize({ kind, turn });
  const near = (x: number, z: number, margin: number) => Math.abs(x - gx) < w + margin && Math.abs(z - gz) < d + margin;
  if (world.fences.some((f) => near(f.gx, f.gz, 0.4))) return false;
  if (DECORATIONS[kind].solid && world.animals.some((a) => a.follow === null && near(a.x, a.z, 0.35))) return false;
  return world.decorations.every((other) => {
    const [ow, od] = halfSize(other);
    return Math.abs(other.gx - gx) >= w + ow - 0.05 || Math.abs(other.gz - gz) >= d + od - 0.05;
  });
}

/** The piece right in front of a player. */
export function decoAhead(world: World, player: Player): Decoration | undefined {
  const x = player.x + Math.sin(player.facing) * 0.8;
  const z = player.z + Math.cos(player.facing) * 0.8;
  return world.decorations.find((d) => covers(d, x, z)) ?? world.decorations.find((d) => covers(d, x, z, 0.3));
}

export function buyDeco(world: World, player: Player, kind: DecoKind): boolean {
  const { price } = DECORATIONS[kind];
  if (!SHOP_DECOS.includes(kind) || world.coins < price) return false;
  world.coins -= price;
  world.decoBox[kind]++;
  // In the hand at once, ready to be placed.
  player.held = 'decoBox';
  player.deco = kind;
  return true;
}

export function returnDeco(world: World, kind: DecoKind): boolean {
  if (!SHOP_DECOS.includes(kind) || world.decoBox[kind] < 1) return false;
  world.decoBox[kind]--;
  world.coins += DECORATIONS[kind].price;
  return true;
}

export function placeDeco(world: World, player: Player, kind: DecoKind): Decoration | null {
  const { gx, gz, turn } = decoSpot(player, kind);
  if (world.decoBox[kind] < 1 || !canDecorate(world, kind, gx, gz, turn)) return null;
  world.decoBox[kind]--;
  const deco: Decoration = { id: Math.max(0, ...world.decorations.map((d) => d.id)) + 1, kind, gx, gz, turn, color: player.decoColor };
  world.decorations.push(deco);
  return deco;
}

/** Back into the box and into the hand, so moving something is easy. */
export function takeDeco(world: World, player: Player, deco: Decoration): void {
  world.decorations = world.decorations.filter((d) => d !== deco);
  world.decoBox[deco.kind]++;
  Object.assign(player, { held: 'decoBox', deco: deco.kind, decoColor: deco.color });
}

/** A new kind makes the village cosier. Returns the present that comes with this heart, if any. */
export function growCosy(world: World, kind: DecoKind): { hearts: number; present: (typeof COSY_PRESENTS)[number] | undefined } | null {
  if (!SHOP_DECOS.includes(kind) || world.cosy.includes(kind)) return null;
  world.cosy.push(kind);
  const hearts = world.cosy.length;
  const present = COSY_PRESENTS.find((p) => p.hearts === hearts);
  if (present?.piece) world.decoBox[present.piece]++;
  return { hearts, present };
}

// --- Sitting ---------------------------------------------------------------

export interface SeatPlace extends Point {
  facing: number;
}

/** Where someone on this seat is, or null when the piece is gone. */
export function seatPlace(world: World, { id, spot }: SeatRef): SeatPlace | null {
  const deco = decoById(world, id);
  const seat = deco && DECORATIONS[deco.kind].seats?.[spot];
  if (!deco || !seat) return null;
  const angle = deco.turn * QUARTER;
  return {
    x: deco.gx + seat.x * Math.cos(angle) + seat.z * Math.sin(angle),
    z: deco.gz - seat.x * Math.sin(angle) + seat.z * Math.cos(angle),
    facing: (deco.turn + seat.turn) * QUARTER,
  };
}

/** The nearest seat of a piece that nobody has. */
export function freeSeat(world: World, deco: Decoration, from: Point): SeatRef | null {
  const taken = [...world.players, ...world.villagers].flatMap(({ seat }) => (seat?.id === deco.id ? [seat.spot] : []));
  const free = (DECORATIONS[deco.kind].seats ?? []).flatMap((_, spot) => {
    if (taken.includes(spot)) return [];
    const ref = { id: deco.id, spot };
    const at = seatPlace(world, ref)!;
    return [{ ref, distance: Math.hypot(at.x - from.x, at.z - from.z) }];
  });
  return free.sort((a, b) => a.distance - b.distance)[0]?.ref ?? null;
}

export function sitDown(world: World, player: Player, deco: Decoration): boolean {
  const seat = freeSeat(world, deco, player);
  if (!seat) return false;
  Object.assign(player, seatPlace(world, seat), { seat });
  return true;
}
