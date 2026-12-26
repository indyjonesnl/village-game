import { COSY_KINDS, COSY_PRESENTS, DECORATIONS, MAX_DECORATIONS, SHOP_DECOS } from '../data/decorations';
import { BED, DOORMAT, DOORWAY_Z, DOORWAYS, dwellingAt, dwellingX, FIXED, ROOM_BACK, ROOM_FRONT, ROOMS, WARDROBE } from '../data/house';
import type { Point } from '../data/layout';
import { covers, halfSize, isGrass } from './ground';
import { firstRoom, isIndoors, roomOpen, wallBetween } from './house';
import { ownerOf, ownerPack, packOf } from './packs';
import type { Decoration, DecoKind, Pack, Player, SeatRef, World } from './types';

const QUARTER = Math.PI / 2;
/** Pictures belong to the squares along the back wall. */
const WALL_ROW = Math.ceil(ROOM_BACK);
/** Places in the house where children need to stand, and how much room they need. */
const IN_FRONT: [x: number, z: number, room: number][] = [
  [DOORMAT.x, DOORMAT.z, 0.55],
  [DOORMAT.x, DOORMAT.z - 1, 0.4],
  [WARDROBE.x, WARDROBE.z + 0.9, 0.35],
  [BED.x + 1, BED.z + 0.4, 0.3],
  ...ROOMS.map(({ catalog }): [number, number, number] => [catalog.x, catalog.z + 0.9, 0.35]),
  ...DOORWAYS.map(({ x }): [number, number, number] => [x, DOORWAY_Z, 0.9]),
];

export const layerOf = (kind: DecoKind): 'floor' | 'stand' | 'wall' => DECORATIONS[kind].layer ?? 'stand';

export const decoById = (world: World, id: number): Decoration | undefined => world.decorations.find((d) => d.id === id);

/** Whether a child looks at the back wall from nearby, so that pictures are at hand. */
const facesWall = (player: Player): boolean => isIndoors(player.x) && player.z < 0.8 && Math.cos(player.facing) < -0.5;

/** Where a piece would go: in front of the player, and looking at them. */
export function decoSpot(player: Player, kind: DecoKind): { gx: number; gz: number; turn: number } {
  if (layerOf(kind) === 'wall' && facesWall(player)) return { gx: Math.round(player.x), gz: WALL_ROW, turn: 0 };
  const turn = (((Math.round((player.facing + Math.PI) / QUARTER) % 4) + 4) % 4);
  const reach = Math.max(1.1, DECORATIONS[kind].half[1] + 0.85);
  return { gx: Math.round(player.x + Math.sin(player.facing) * reach) + 0, gz: Math.round(player.z + Math.cos(player.facing) * reach) + 0, turn };
}

/** Whether the ground under a whole piece is open grass. */
export function onGrass(kind: DecoKind, gx: number, gz: number, turn: number): boolean {
  const [w, d] = halfSize({ kind, turn });
  return [-1, 0, 1].every((x) => [-1, 0, 1].every((z) => isGrass(gx + x * w, gz + z * d)));
}

const inside = (x0: number, x1: number, x: number, w: number) => x - w >= x0 - 0.01 && x + w <= x1 + 0.01;
const gapTo = (x: number, z: number, { gx, gz }: { gx: number; gz: number }, [w, d]: [number, number]) => Math.hypot(Math.max(0, Math.abs(x - gx) - w), Math.max(0, Math.abs(z - gz) - d));

/** Whether a piece may be here at all, whatever else already is. */
export function fits(world: World, kind: DecoKind, gx: number, gz: number, turn: number): boolean {
  const layer = layerOf(kind);
  if (!isIndoors(gx)) return layer !== 'wall' && onGrass(kind, gx, gz, turn);
  const [w, d] = halfSize({ kind, turn });
  // Every house is the same inside.
  const x = gx - dwellingX(dwellingAt(gx));
  const room = ROOMS.find((r, i) => inside(r.x0, r.x1, x, w) && roomOpen(world, firstRoom(gx) + i));
  if (!room) return false;
  if (layer === 'wall') return gz === WALL_ROW && turn === 0 && Math.abs(x - room.pane) >= 1 && Math.abs(x - WARDROBE.x) >= w + WARDROBE.w / 2;
  if (!inside(ROOM_BACK, ROOM_FRONT, gz, d)) return false;
  if (layer === 'floor') return true;
  if (FIXED.some((f) => Math.abs(f.x - x) < f.w / 2 + w && Math.abs(f.z - gz) < f.d / 2 + d)) return false;
  return IN_FRONT.every(([fx, fz, space]) => gapTo(fx, fz, { gx: x, gz }, [w, d]) > space);
}

export function canDecorate(world: World, kind: DecoKind, gx: number, gz: number, turn: number): boolean {
  if (world.decorations.length >= MAX_DECORATIONS || !fits(world, kind, gx, gz, turn)) return false;
  const [w, d] = halfSize({ kind, turn });
  const near = (x: number, z: number, margin: number) => Math.abs(x - gx) < w + margin && Math.abs(z - gz) < d + margin;
  if (world.fences.some((f) => near(f.gx, f.gz, 0.4))) return false;
  if (world.flowers.some((f) => near(f.gx, f.gz, 0.3))) return false;
  if (DECORATIONS[kind].solid && world.animals.some((a) => a.follow === null && near(a.x, a.z, 0.35))) return false;
  return world.decorations.every((other) => {
    if (layerOf(other.kind) !== layerOf(kind)) return true;
    const [ow, od] = halfSize(other);
    return Math.abs(other.gx - gx) >= w + ow - 0.05 || Math.abs(other.gz - gz) >= d + od - 0.05;
  });
}

/** The piece right in front of a player. */
export function decoAhead(world: World, player: Player): Decoration | undefined {
  const x = player.x + Math.sin(player.facing) * 0.8;
  const z = player.z + Math.cos(player.facing) * 0.8;
  // What stands on a rug or below a picture is nearest at hand.
  for (const layer of ['stand', 'wall', 'floor'] as const) {
    const pieces = world.decorations.filter((d) => layerOf(d.kind) === layer && !wallBetween(player, { x: d.gx, z: d.gz }));
    // Pictures come off the wall from every place where they can be hung.
    if (layer === 'wall' && facesWall(player)) {
      const beside = (d: Decoration) => Math.abs(d.gx - player.x);
      const picture = pieces.filter((d) => beside(d) <= 0.6).sort((a, b) => beside(a) - beside(b))[0];
      if (picture) return picture;
    }
    const found = pieces.find((d) => covers(d, x, z)) ?? pieces.find((d) => covers(d, x, z, 0.3));
    if (found) return found;
  }
  return undefined;
}

export function buyDeco(world: World, player: Player, kind: DecoKind): boolean {
  const { price } = DECORATIONS[kind];
  const pack = packOf(world, player);
  if (!SHOP_DECOS.includes(kind) || pack.coins < price) return false;
  pack.coins -= price;
  pack.decoBox[kind]++;
  // In the hand at once, ready to be placed.
  player.held = 'decoBox';
  player.deco = kind;
  return true;
}

export function returnDeco(pack: Pack, kind: DecoKind): boolean {
  if (!SHOP_DECOS.includes(kind) || pack.decoBox[kind] < 1) return false;
  pack.decoBox[kind]--;
  pack.coins += DECORATIONS[kind].price;
  return true;
}

export function placeDeco(world: World, player: Player, kind: DecoKind): Decoration | null {
  const { gx, gz, turn } = decoSpot(player, kind);
  const pack = packOf(world, player);
  if (pack.decoBox[kind] < 1 || !canDecorate(world, kind, gx, gz, turn)) return null;
  pack.decoBox[kind]--;
  const deco: Decoration = { id: Math.max(0, ...world.decorations.map((d) => d.id)) + 1, kind, gx, gz, turn, color: player.decoColor, ...ownerOf(world, pack) };
  world.decorations.push(deco);
  return deco;
}

/** Back into the box of its owner, and into the hand, so moving something is easy. */
export function takeDeco(world: World, player: Player, deco: Decoration): void {
  world.decorations = world.decorations.filter((d) => d !== deco);
  const mine = packOf(world, player);
  const pack = ownerPack(world, deco, mine);
  pack.decoBox[deco.kind]++;
  if (pack === mine) Object.assign(player, { held: 'decoBox', deco: deco.kind, decoColor: deco.color });
}

/** A new kind makes the village cosier. Returns the present that comes with this heart, if any. */
export function growCosy(world: World, pack: Pack, kind: DecoKind): { hearts: number; present: (typeof COSY_PRESENTS)[number] | undefined } | null {
  if (!COSY_KINDS.includes(kind) || world.cosy.includes(kind)) return null;
  world.cosy.push(kind);
  world.deeds.cosy = world.cosy.length;
  const hearts = world.cosy.length;
  const present = COSY_PRESENTS.find((p) => p.hearts === hearts);
  if (present?.piece) pack.decoBox[present.piece]++;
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
