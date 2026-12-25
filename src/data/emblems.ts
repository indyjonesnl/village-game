import type { EMBLEMS } from './avatars';

type Emblem = (typeof EMBLEMS)[number];
/** A round part, or the corners of a flat one. All on a field of 48 by 48. */
export type EmblemPart = { x: number; y: number; r: number } | [x: number, y: number][];

const dot = (x: number, y: number, r: number): EmblemPart => ({ x, y, r });
const oval = (x: number, y: number, rx: number, ry: number): EmblemPart =>
  Array.from({ length: 24 }, (_, i) => [x + Math.cos((i / 24) * Math.PI * 2) * rx, y + Math.sin((i / 24) * Math.PI * 2) * ry]);
const arc = (x: number, y: number, r: number, from: number, to: number): [number, number][] =>
  Array.from({ length: 17 }, (_, i) => [x + Math.cos(from + ((to - from) * i) / 16) * r, y + Math.sin(from + ((to - from) * i) / 16) * r]);

/** One mark for each character. Simple enough to know at a glance on a flag or a backpack. */
export const EMBLEM_SHAPES: Record<Emblem, EmblemPart[]> = {
  star: [Array.from({ length: 10 }, (_, i) => [24 + Math.sin((i * Math.PI) / 5) * (i % 2 ? 8.5 : 20), 25 - Math.cos((i * Math.PI) / 5) * (i % 2 ? 8.5 : 20)])],
  heart: [dot(15.5, 18, 9.5), dot(32.5, 18, 9.5), [[7.5, 23], [15.5, 17], [24, 14], [32.5, 17], [40.5, 23], [24, 42]]],
  cat: [oval(24, 28, 16, 13), [[9, 26], [10, 7], [23, 17]], [[39, 26], [38, 7], [25, 17]]],
  rocket: [[[24, 3], [31, 12], [32, 31], [16, 31], [17, 12]], [[16, 20], [8, 36], [16, 32]], [[32, 20], [40, 36], [32, 32]], [[19, 33], [29, 33], [24, 45]]],
  flower: [...Array.from({ length: 6 }, (_, i) => dot(24 + Math.sin((i * Math.PI) / 3) * 13, 24 - Math.cos((i * Math.PI) / 3) * 13, 6.8)), dot(24, 24, 5)],
  fish: [oval(20, 24, 16, 11), [[32, 24], [45, 12], [45, 36]]],
  moon: [[...arc(22, 24, 18, -1, -Math.PI * 2 + 1), ...arc(32, 24, 15.5, -Math.PI * 2 + 1.75, -1.75)]],
  crown: [[[8, 38], [5, 14], [16, 24], [24, 8], [32, 24], [43, 14], [40, 38]]],
  butterfly: [oval(13, 16, 10, 9), oval(35, 16, 10, 9), oval(15, 33, 7.5, 7), oval(33, 33, 7.5, 7), oval(24, 24, 2.6, 15)],
  car: [[[4, 33], [4, 24], [13, 21], [18, 12], [31, 12], [37, 21], [44, 25], [44, 33]], dot(14, 34, 5.5), dot(34, 34, 5.5)],
  dino: [oval(22, 28, 13, 8), [[27, 24], [34, 9], [39, 10], [34, 30]], oval(38, 10, 6, 4), [[12, 24], [2, 34], [14, 33]], [[13, 31], [13, 42], [19, 42], [19, 31]], [[25, 31], [25, 42], [31, 42], [31, 31]]],
  lightning: [[[29, 3], [10, 27], [22, 27], [17, 45], [38, 19], [26, 19]]],
};
