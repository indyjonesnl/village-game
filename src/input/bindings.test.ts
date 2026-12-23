import { expect, test } from 'vitest';
import { ACTIONS, buttonName, canBind, defaultKeys, keyName, readKeys, rebind } from './bindings';

test('every action of both players has a key, and only pause is shared', () => {
  const keys = defaultKeys();
  const used = ACTIONS.filter((a) => a !== 'pause').flatMap((a) => [keys.keysA[a], keys.keysB[a]]);
  expect(new Set(used).size).toBe(16);
  expect(keys.keysA.pause).toBe(keys.keysB.pause);
});

test('choosing a key that is in use swaps, so nothing is ever left without a key', () => {
  const before = defaultKeys();
  const keys = rebind(before, 'keysB', 'hop', 'KeyE');
  expect(keys.keysB.hop).toBe('KeyE');
  expect(keys.keysA.do).toBe('ShiftRight');
  expect(before, 'the old set is not changed').toEqual(defaultKeys());
  expect(rebind(before, 'keysA', 'do', 'KeyE')).toEqual(before);
});

test('both players may use the same key for pause', () => {
  const keys = rebind(defaultKeys(), 'keysA', 'pause', 'KeyP');
  expect([keys.keysA.pause, keys.keysB.pause]).toEqual(['KeyP', 'Escape']);
  expect(rebind(keys, 'keysA', 'pause', 'Escape')).toEqual(defaultKeys());
});

test('moving a shared pause key onto a used key leaves no key with two meanings', () => {
  for (const id of ['keysA', 'keysB'] as const) {
    const keys = rebind(rebind(defaultKeys(), 'keysA', 'hop', 'KeyF'), id, 'pause', 'KeyF');
    expect([keys.keysA.pause, keys.keysB.pause, keys.keysA.hop]).toEqual(['KeyF', 'KeyF', 'Escape']);
    expect(readKeys(keys)).toEqual(keys);
  }
});

test('keys the browser or computer needs cannot be used', () => {
  for (const code of ['F5', 'F11', 'MetaLeft', 'ControlLeft', 'AltRight', 'Tab', 'ContextMenu', '']) expect(canBind(code), code).toBe(false);
  for (const code of ['KeyP', 'Backspace', 'Numpad0', 'ShiftLeft', 'Escape']) expect(canBind(code), code).toBe(true);
});

test('stored keys that make no sense give the usual ones', () => {
  const good = rebind(defaultKeys(), 'keysB', 'hop', 'Backspace');
  expect(readKeys(JSON.parse(JSON.stringify(good)))).toEqual(good);
  const double = defaultKeys();
  double.keysB.do = 'KeyE';
  const missing: any = defaultKeys();
  delete missing.keysA.up;
  for (const bad of [null, 'x', {}, double, missing, { ...good, keysA: { ...good.keysA, do: 'F5' } }]) expect(readKeys(bad)).toEqual(defaultKeys());
});

test('names as printed on the keys', () => {
  expect(['KeyE', 'Digit4', 'ArrowUp', 'ShiftRight', 'Space', 'Escape', 'Comma'].map(keyName)).toEqual(['E', '4', '↑', 'Right Shift', 'Space', 'Esc', ',']);
  expect(buttonName(defaultKeys(), 'pad0', 'hop')).toBe('B');
  expect(buttonName(defaultKeys(), 'keysB', 'hop')).toBe('Right Shift');
});
