import { mine } from '../sim/testing';
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { openDB } from 'idb';
import { beforeEach, expect, test } from 'vitest';
import { createWorld } from '../sim/world';
import type { SaveFile } from './format';
import { SaveStore } from './store';

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});
const makeFile = (coins: number): SaveFile => {
  const world = createWorld(1);
  mine(world).coins = coins;
  return { format: 'village-game', version: 3, savedAt: coins, picture: '', world };
};
const raw = async (key: string, value?: unknown) => {
  const db = await openDB('village-game', 1);
  if (value !== undefined) await db.put('slots', value, key);
  const result = await db.get('slots', key);
  db.close();
  return result;
};

test('saves and loads, keeping slots apart', async () => {
  const store = await SaveStore.open();
  await store.save(0, makeFile(1));
  await store.save(2, makeFile(3));
  expect(await store.load(0)).toEqual({ file: makeFile(1), from: 'current' });
  expect(await store.load(1)).toBeNull();
  expect((await store.list()).map((s) => [s.slot, s.state, s.savedAt])).toEqual([[0, 'ok', 1], [2, 'ok', 3]]);
});

test('a damaged save falls back to the one before', async () => {
  const store = await SaveStore.open();
  await store.save(0, makeFile(1));
  await store.save(0, makeFile(2));
  await raw('0:current', { broken: true });
  expect(await store.load(0)).toEqual({ file: makeFile(1), from: 'previous' });
  await store.save(0, makeFile(5));
  await raw('0:current', { broken: true });
  expect((await store.load(0))!.file.world.chest.coins, 'the good copy survived').toBe(1);
});

test('when both copies are damaged nothing is thrown away', async () => {
  const store = await SaveStore.open();
  await store.save(0, makeFile(1));
  await raw('0:current', 'junk');
  await raw('0:previous', 'more junk');
  await expect(store.load(0), 'not the same as an empty place').rejects.toThrow('Cannot read');
  expect(await store.list()).toMatchObject([{ slot: 0, state: 'damaged' }]);
  expect(await raw('0:current')).toBe('junk');
});

test('a village from a newer game is never overwritten or replaced by an older copy', async () => {
  const store = await SaveStore.open();
  await store.save(0, makeFile(1));
  await store.save(0, makeFile(2));
  await raw('0:current', { ...makeFile(3), version: 4 });
  await expect(store.load(0)).rejects.toThrow('newer');
  await expect(store.save(0, makeFile(4))).rejects.toThrow();
  expect((await raw('0:current')).version).toBe(4);
});

test('removing a village empties its slot', async () => {
  const store = await SaveStore.open();
  await store.save(0, makeFile(1));
  await store.save(0, makeFile(2));
  await store.remove(0);
  expect(await store.load(0)).toBeNull();
  expect(await store.list()).toEqual([]);
});
