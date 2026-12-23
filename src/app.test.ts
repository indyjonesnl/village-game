// @vitest-environment jsdom
import { beforeEach, expect, test } from 'vitest';
import { App, type AppScene } from './app';
import { InputManager } from './input/manager';
import { readSave, type SaveFile } from './save/format';
import type { SaveSlot, SaveStore } from './save/store';
import { PLACES } from './data/layout';
import { Settings } from './settings';
import { testAvatar } from './sim/testing';
import { createWorld } from './sim/world';

let files: Map<SaveSlot, SaveFile>;
let app: App;
let pads: any[];
let time: number;
let root: HTMLElement;

const scene: AppScene = {
  onEvent() {}, update() {}, draw() {}, takePicture: () => '', screenPosition: () => ({ x: 10, y: 10 }),
};
const store = () => ({
  save: async (slot: SaveSlot, file: SaveFile) => void files.set(slot, structuredClone(file)),
  load: async (slot: SaveSlot) => (files.has(slot) ? { file: readSave(files.get(slot)), from: 'current' } : null),
  list: async () => [...files].map(([slot, f]) => ({ slot, picture: f.picture, savedAt: f.savedAt, state: 'ok' })),
  remove: async (slot: SaveSlot) => void files.delete(slot),
}) as unknown as SaveStore;

const pad = (index: number) => ({ index, connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) });
const frame = async (count = 1) => {
  for (let i = 0; i < count; i++) {
    app.frame((time += 50));
    await Promise.resolve();
  }
  await new Promise((resolve) => setTimeout(resolve, 0));
};
const press = async (index: number, button = 0) => {
  pads[index].buttons[button].pressed = true;
  await frame();
  pads[index].buttons[button].pressed = false;
  await frame();
};
const show = (slot: number) => root.querySelector<HTMLElement>(`.half[data-slot="${slot}"]`);

async function start(withStore: SaveStore | null = store()) {
  root = document.createElement('div');
  const input = new InputManager(new EventTarget(), () => pads);
  app = new App({ root, scene, input, store: withStore, settings: new Settings(), portraits: { draw() {} }, now: () => time });
  await app.showTitle();
  await frame();
}
/** Starts a village holding two known characters and joins both players. */
async function playTogether() {
  const world = createWorld(1);
  world.avatars = [testAvatar('a'), testAvatar('b')];
  files.set(0, { format: 'village-game', version: 1, savedAt: time, picture: '', world });
  await start();
  await press(0);
  await press(0);
  await press(1);
  await press(1);
  expect(app.world.players.map((p) => [p.slot, p.avatarId])).toEqual([[0, 'a'], [1, 'b']]);
}

beforeEach(() => {
  files = new Map();
  pads = [pad(0), pad(1)];
  time = 1_000_000;
  localStorage.clear();
});

test('a new village: choose, make a character, play, and find it again', async () => {
  await start();
  await press(0);
  expect(root.querySelector('.characters')).not.toBeNull();
  await press(0);
  expect(root.querySelector('.wardrobe')).not.toBeNull();
  pads[0].axes = [1, 0];
  await frame(60);
  pads[0].axes = [0, 0];
  await press(0);
  expect(app.world.players).toHaveLength(1);
  expect(files.get(0)!.world.avatars).toHaveLength(1);
});

test('one child in the shop does not stop the other from walking', async () => {
  await playTogether();
  Object.assign(app.world.players[1]!, { x: PLACES.shop.x, z: PLACES.shop.z + 1, facing: Math.PI });
  app.world.villagers = [];
  await press(1);
  expect(show(1)!.querySelector('.shop')).not.toBeNull();
  const before = app.world.players.map((p) => p.x);
  pads[0].axes = [1, 0];
  pads[1].axes = [1, 0];
  await frame(10);
  expect(app.world.players[0]!.x).toBeGreaterThan(before[0]! + 1);
  expect(app.world.players[1]!.x).toBe(before[1]);
  pads[1].axes = [0, 0];
  await press(1, 1);
  expect(show(1)!.querySelector('.shop')).toBeNull();
});

test('a controller that dies closes its menu; coming back goes on playing', async () => {
  await playTogether();
  Object.assign(app.world.players[1]!, { x: PLACES.shop.x, z: PLACES.shop.z + 1, facing: Math.PI });
  app.world.villagers = [];
  await press(1);
  const kept = pads[1];
  pads[1] = null;
  await frame(2);
  expect(show(1)!.querySelector('.shop')).toBeNull();
  expect(show(1)!.querySelector('.lost')).not.toBeNull();
  expect(app.world.players).toHaveLength(2);
  pads[1] = kept;
  await frame(2);
  expect(show(1)!.querySelector('.lost')).toBeNull();
});

test('pause stops the world for both, and either child can continue', async () => {
  await playTogether();
  await press(0, 9);
  const { tick } = app.world;
  await frame(20);
  expect(app.world.tick).toBe(tick);
  await press(1);
  await frame(5);
  expect(app.world.tick).toBeGreaterThan(tick);
});

test('leaving keeps the other child playing; the last one leaving saves and shows the title', async () => {
  await playTogether();
  const leave = async (index: number) => {
    await press(index, 9);
    for (let i = 0; i < 9 && root.querySelector<HTMLElement>('.pause .selected')!.dataset.id !== 'leave'; i++) {
      pads[index].axes = [1, 0];
      await frame();
      pads[index].axes = [0, 0];
      await frame();
    }
    await press(index);
  };
  await leave(0);
  expect(app.world.players.map((p) => p.slot)).toEqual([1]);
  app.world.coins = 77;
  await leave(1);
  expect(root.querySelector('.title')).not.toBeNull();
  expect(files.get(0)!.world.coins).toBe(77);
});

test('without storage the game can still be played, with a warning picture', async () => {
  await start(null);
  await press(0);
  await press(0);
  pads[0].axes = [1, 0];
  await frame(60);
  pads[0].axes = [0, 0];
  await press(0);
  expect(app.world.players).toHaveLength(1);
  expect(show(0)!.querySelector('.not-saving')!.classList.contains('shown')).toBe(true);
});

test('gifts and the new neighbour are shown to both children, one after the other', async () => {
  await playTogether();
  app.world.villagers = [];
  app.world.arrival = 'pending';
  app.world.clock = 2999;
  await frame(3);
  for (const slot of [0, 1]) expect(show(slot)!.querySelector('.card')!.textContent).toContain('friend');
  await frame(120);
  for (const slot of [0, 1]) expect(show(slot)!.querySelector('.card')!.textContent).toContain('hat');
  await frame(120);
  expect(root.querySelector('.card')).toBeNull();
});

test('coming back after days gives a present', async () => {
  await playTogether();
  const file = files.get(0)!;
  file.savedAt = time - 4 * 86_400_000;
  file.world.coins = 1;
  await start();
  await press(0);
  await press(0);
  expect(app.world.coins).toBe(21);
  expect(root.querySelector('.card')!.textContent).toContain('+20');
  expect(root.querySelector('.card')).not.toBeNull();
});
