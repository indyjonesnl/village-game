// @vitest-environment jsdom
import { COUNTERS } from './data/interiors';
import { beforeEach, expect, test } from 'vitest';
import { App, type AppScene } from './app';
import { InputManager } from './input/manager';
import { readSave, SaveError, type SaveFile } from './save/format';
import type { SaveSlot, SaveStore } from './save/store';
import { Settings } from './settings';
import { mine, testAvatar } from './sim/testing';
import { createWorld } from './sim/world';

let files: Map<SaveSlot, SaveFile>;
let app: App;
let pads: any[];
let time: number;
let root: HTMLElement;

let drawn: string[] = [];
const scene: AppScene = {
  onEvent() {}, update() {}, draw: () => void drawn.push('view'), takePicture: () => (drawn.push('photo'), ''), screenPosition: () => ({ x: 10, y: 10 }),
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
  files.set(0, { format: 'village-game', version: 3, savedAt: time, picture: '', world });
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
  Object.assign(app.world.players[1]!, { x: COUNTERS.shop.x, z: COUNTERS.shop.z + 0.9, facing: Math.PI });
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
  Object.assign(app.world.players[1]!, { x: COUNTERS.shop.x, z: COUNTERS.shop.z + 0.9, facing: Math.PI });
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

test('the keys page opens from the title and from pause, and leads back there', async () => {
  await start();
  root.querySelector<HTMLElement>('.title [data-id=controls]')!.click();
  await press(0, 1);
  expect(root.querySelector('.title')).not.toBeNull();
  expect(root.querySelector('.controls')).toBeNull();
  await playTogether();
  await press(0, 9);
  root.querySelector<HTMLElement>('.pause [data-id=controls]')!.click();
  expect(root.querySelector('.controls')).not.toBeNull();
  const { tick } = app.world;
  await frame(5);
  expect(app.world.tick).toBe(tick);
  await press(0, 1);
  expect(root.querySelector('.pause')).not.toBeNull();
  await press(0, 1);
  await frame(5);
  expect(app.world.tick).toBeGreaterThan(tick);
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
  mine(app.world).coins = 77;
  await leave(1);
  expect(root.querySelector('.title')).not.toBeNull();
  expect(files.get(0)!.world.packs.b!.coins).toBe(77);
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

/** A village worth keeping, in a store that goes wrong. */
async function openWith(broken: Partial<Record<'list' | 'load', (call: number) => void>>) {
  const world = createWorld(1);
  world.avatars = [testAvatar('a')];
  world.chest.coins = 999;
  files.set(0, { format: 'village-game', version: 3, savedAt: time, picture: '', world });
  const good = store() as any;
  const calls = { list: 0, load: 0 };
  await start({
    ...good,
    list: async () => (broken.list?.(++calls.list), good.list()),
    load: async (slot: SaveSlot) => (broken.load?.(++calls.load), good.load(slot)),
  });
}
const oops = () => {
  throw new Error('disk trouble');
};

test('storage that fails once still finds the village', async () => {
  await openWith({ list: (n) => n === 1 && oops(), load: (n) => n === 1 && oops() });
  await press(0);
  await press(0);
  expect(app.world.chest.coins).toBe(999);
});

test('a village that cannot be read is never written over', async () => {
  await openWith({ list: oops, load: oops });
  await press(0);
  await press(0);
  pads[0].axes = [1, 0];
  await frame(60);
  pads[0].axes = [0, 0];
  await press(0);
  expect(app.world.players).toHaveLength(1);
  expect(show(0)!.querySelector('.not-saving')!.classList.contains('shown')).toBe(true);
  await frame(1300);
  expect(files.get(0)!.world.chest.coins).toBe(999);
});

test('a damaged village leads back to the title', async () => {
  await openWith({
    load: () => {
      throw new SaveError('damaged');
    },
  });
  await press(0);
  expect(root.querySelector('.title')).not.toBeNull();
  expect(root.querySelector('.characters')).toBeNull();
  expect(files.get(0)!.world.chest.coins).toBe(999);
});

test('a village without characters is not kept', async () => {
  await start();
  await press(0);
  await app.save();
  expect(files.size).toBe(0);
});

test('the photo for the save is never the last thing drawn', async () => {
  await playTogether();
  for (let i = 0; i < 700; i++) {
    drawn = [];
    await frame();
    if (drawn.includes('photo')) break;
  }
  expect(drawn).toContain('photo');
  expect(drawn.at(-1)).toBe('view');
});

test('a controller that dies during pause leaves the other child able to go on', async () => {
  await playTogether();
  await press(1, 9);
  pads[1] = null;
  await frame(2);
  await press(0);
  expect(root.querySelector('.pause')).toBeNull();
  const { tick } = app.world;
  await frame(5);
  expect(app.world.tick).toBeGreaterThan(tick);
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
  mine(file.world).coins = 1;
  await start();
  await press(0);
  await press(0);
  expect(mine(app.world).coins).toBe(21);
  expect(root.querySelector('.card')!.textContent).toContain('+20');
  expect(root.querySelector('.card')).not.toBeNull();
});

const click = (selector: string) => {
  const target = root.querySelector<HTMLElement>(selector)!;
  target.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  target.click();
};

test('a village opened with the mouse has room for two controllers', async () => {
  await start();
  click('.title [data-id="0"]');
  await frame(2);
  expect(show(0)).not.toBeNull();
  await press(0);
  expect(app.game.input.deviceOf(0)).toBe('pad0');
  expect(show(1)).toBeNull();
  await press(1);
  await frame();
  expect(app.game.input.deviceOf(1)).toBe('pad1');
  expect(show(1)!.querySelector('.characters')).not.toBeNull();
});

test('a controller that is not playing yet is invited, as long as there is room', async () => {
  const world = createWorld(1);
  world.avatars = [testAvatar('a'), testAvatar('b')];
  files.set(0, { format: 'village-game', version: 3, savedAt: time, picture: '', world });
  pads = [pad(0)];
  await start();
  const invited = () => root.querySelector('.join-in')!.classList.contains('shown');
  await press(0);
  await press(0);
  expect(invited()).toBe(false);
  pads.push(pad(1));
  await frame();
  expect(invited()).toBe(true);
  await press(1);
  await frame();
  expect(invited()).toBe(false);
});

test('the title says which button to press, before any controller is seen', async () => {
  pads = [];
  await start();
  expect(root.querySelector('.title .press-do')!.textContent).toContain('A / ✕');
});

test('while the first player chooses, a controller the browser still hides is invited too', async () => {
  const world = createWorld(1);
  world.avatars = [testAvatar('a')];
  files.set(0, { format: 'village-game', version: 3, savedAt: time, picture: '', world });
  pads = [pad(0)];
  await start();
  const invited = () => root.querySelector('.join-in')!.classList.contains('shown');
  expect(invited()).toBe(false);
  await press(0);
  expect(root.querySelector('.characters')).not.toBeNull();
  expect(invited()).toBe(true);
  expect(root.querySelector('.join-in')!.textContent).toContain('A / ✕');
  await press(0);
  expect(app.world.players).toHaveLength(1);
  expect(invited()).toBe(false);
});

test('labels follow the device that is used, also in a menu that is open', async () => {
  const world = createWorld(1);
  world.avatars = [testAvatar('a')];
  files.set(0, { format: 'village-game', version: 3, savedAt: time, picture: '', world });
  pads = [pad(0)];
  await start();
  app.game.input.expect(0);
  await press(0);
  await press(0);
  app.game.input.assign('keysA', 0);
  Object.assign(app.world.players[0]!, { x: COUNTERS.shop.x, z: COUNTERS.shop.z + 0.9, facing: Math.PI });
  app.world.villagers = [];
  app.game.send({ type: 'do', slot: 0 });
  await frame(3);
  const back = () => show(0)!.querySelector('[data-id=back] .cap')!.textContent;
  expect(back()).toBe('Space');
  await frame(101);
  pads[0].axes = [1, 0];
  await frame(3);
  expect(app.game.input.deviceOf(0)).toBe('pad0');
  expect(back()).toBe('B');
});
