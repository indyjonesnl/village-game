import { expect, test, vi } from 'vitest';
import { PLAY_MINUTES, StayAwake, type WakeLockSource } from './awake';

const MINUTE = 60_000;
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** A browser that hands out locks and can take them back, as it does when the window is hidden. */
function browser() {
  const locks: { released: boolean; takeBack(): void }[] = [];
  const request = vi.fn(async () => {
    const listeners: (() => void)[] = [];
    const lock = {
      released: false,
      takeBack() {
        lock.released = true;
        for (const listener of listeners) listener();
      },
      release: async () => lock.takeBack(),
      addEventListener: (_type: 'release', listener: () => void) => void listeners.push(listener),
    };
    locks.push(lock);
    return lock;
  });
  return { source: { request } as WakeLockSource, request, locks, held: () => locks.filter((l) => !l.released).length };
}

test('the screen stays on from the first press, with a single lock', async () => {
  const { source, request, held } = browser();
  const awake = new StayAwake(source);
  awake.update(0, true);
  await settle();
  expect(held()).toBe(0);

  awake.played(1000);
  for (let now = 1000; now < 1100; now += 16) awake.update(now, true);
  await settle();
  awake.update(2000, true);
  await settle();
  expect(held()).toBe(1);
  expect(request).toHaveBeenCalledTimes(1);
});

test('the screen may go dark when nobody has played for a while, and stays on again after a press', async () => {
  const { source, held } = browser();
  const awake = new StayAwake(source);
  awake.played(0);
  awake.update(0, true);
  await settle();
  awake.update(PLAY_MINUTES * MINUTE - 1, true);
  await settle();
  expect(held()).toBe(1);

  awake.update(PLAY_MINUTES * MINUTE + 1, true);
  await settle();
  expect(held()).toBe(0);

  const later = (PLAY_MINUTES + 5) * MINUTE;
  awake.played(later);
  awake.update(later, true);
  await settle();
  expect(held()).toBe(1);
});

test('a lock the browser took back is asked for again once the window is visible', async () => {
  const { source, request, locks, held } = browser();
  const awake = new StayAwake(source);
  awake.played(0);
  awake.update(0, true);
  await settle();
  locks[0]!.takeBack();
  awake.update(10_000, false);
  await settle();
  expect(request).toHaveBeenCalledTimes(1);
  awake.update(20_000, true);
  await settle();
  expect(held()).toBe(1);
});

test('a refusal is tried again later, not on every frame', async () => {
  const { source, request, held } = browser();
  request.mockRejectedValueOnce(new Error('battery low'));
  const awake = new StayAwake(source);
  awake.played(0);
  awake.update(0, true);
  await settle();
  awake.update(16, true);
  awake.update(32, true);
  await settle();
  expect(request).toHaveBeenCalledTimes(1);
  awake.update(10_000, true);
  await settle();
  expect(held()).toBe(1);
});

test('a browser that cannot do this still plays', () => {
  const awake = new StayAwake(undefined);
  awake.played(0);
  expect(() => awake.update(0, true)).not.toThrow();
});
