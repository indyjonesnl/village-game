import { mine } from '../sim/testing';
import { afterEach, expect, test, vi } from 'vitest';
import { createWorld } from '../sim/world';
import type { SaveFile } from './format';
import { acquireWindowLock, SaveSession } from './session';
import type { SaveStore } from './store';

afterEach(() => vi.unstubAllGlobals());
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
function fakeStore() {
  const saved: SaveFile[] = [];
  let release: (() => void) | null = null;
  const fake = {
    saved,
    fail: false,
    slow: false,
    finish: () => release?.(),
    async save(_slot: number, file: SaveFile) {
      if (fake.fail) throw new Error('disk full');
      if (fake.slow) await new Promise<void>((resolve) => (release = resolve));
      saved.push(file);
    },
  };
  return fake;
}
const session = (store: unknown) => new SaveSession(store as SaveStore | null, 0, () => 'data:image/jpeg;base64,x');

test('saves every 30 seconds', async () => {
  const store = fakeStore();
  const s = session(store);
  const w = createWorld(1);
  for (let now = 0; now <= 65_000; now += 1000) {
    s.tick(w, now);
    await settle();
  }
  expect(store.saved.map((f) => f.savedAt)).toEqual([30_000, 60_000]);
  expect(s.status).toBe('saved');
});

test('a failing store is shown, never thrown, and tried again', async () => {
  const store = fakeStore();
  store.fail = true;
  const s = session(store);
  const seen: string[] = [];
  s.onStatus((status) => seen.push(status));
  const w = createWorld(1);
  await s.saveNow(w, 1);
  expect(s.status).toBe('notSaving');
  store.fail = false;
  s.tick(w, 1);
  s.tick(w, 40_000);
  await settle();
  expect(s.status).toBe('saved');
  expect(seen).toContain('notSaving');
});

test('a village that could not be read back is not written', async () => {
  const store = fakeStore();
  const s = session(store);
  const w = createWorld(1);
  mine(w).coins = Number.NaN;
  await s.saveNow(w, 1);
  expect(store.saved).toHaveLength(0);
  expect(s.status).toBe('notSaving');
});

test('without storage the game goes on and says so', async () => {
  const s = session(null);
  expect(s.status).toBe('notSaving');
  s.tick(createWorld(1), 99_999);
  await s.saveNow(createWorld(1), 1);
  expect(s.status).toBe('notSaving');
});

test('saves never overlap, and the last request wins', async () => {
  const store = fakeStore();
  store.slow = true;
  const s = session(store);
  const w = createWorld(1);
  const first = s.saveNow(w, 1);
  mine(w).coins = 5;
  void s.saveNow(w, 2);
  mine(w).coins = 9;
  const last = s.saveNow(w, 3);
  store.finish();
  await settle();
  store.finish();
  await Promise.all([first, last]);
  expect(store.saved.map((f) => [f.savedAt, mine(f.world).coins])).toEqual([[1, 0], [3, 9]]);
});

test('only the first window gets the village', async () => {
  let taken = false;
  vi.stubGlobal('navigator', {
    locks: {
      request: (_name: string, _options: unknown, callback: (lock: unknown) => unknown) => {
        const lock = taken ? null : {};
        taken = true;
        return Promise.resolve(callback(lock));
      },
    },
  });
  expect(await acquireWindowLock()).toBe(true);
  expect(await acquireWindowLock()).toBe(false);
});

test('a browser without locks may still play', async () => {
  vi.stubGlobal('navigator', {});
  expect(await acquireWindowLock()).toBe(true);
});
