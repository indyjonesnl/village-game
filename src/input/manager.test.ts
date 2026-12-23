import { beforeEach, expect, test } from 'vitest';
import { defaultKeys, rebind } from './bindings';
import { InputManager } from './manager';

type FakePad = { index: number; connected: boolean; axes: number[]; buttons: { pressed: boolean }[] };
let pads: (FakePad | null)[];
let target: EventTarget;
let input: InputManager;

const pad = (index: number): FakePad => ({
  index, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
});
const key = (type: 'keydown' | 'keyup', code: string, extra: object = {}) => {
  const event = Object.assign(new Event(type, { cancelable: true }), { code, repeat: false, ...extra });
  target.dispatchEvent(event);
  return event;
};
const press = (p: FakePad, button: number, down = true) => (p.buttons[button]!.pressed = down);

beforeEach(() => {
  pads = [];
  target = new EventTarget();
  input = new InputManager(target, () => pads as unknown as (Gamepad | null)[]);
});

test('holding Do counts once', () => {
  input.assign('keysA', 0);
  key('keydown', 'KeyE');
  key('keydown', 'KeyE', { repeat: true });
  expect([...input.poll().slots[0].pressed]).toEqual(['do']);
  expect(input.poll().slots[0].pressed.size).toBe(0);
});

test('a tap shorter than a frame is not lost', () => {
  input.assign('keysA', 0);
  key('keydown', 'KeyE');
  key('keyup', 'KeyE');
  expect(input.poll().slots[0].pressed.has('do')).toBe(true);
});

test('a quick tap on a direction is not lost either', () => {
  input.assign('keysA', 0);
  key('keydown', 'KeyD');
  key('keyup', 'KeyD');
  expect(input.poll().slots[0].x).toBe(1);
  expect(input.poll().slots[0].x).toBe(0);
});

test('the press that joins is not also delivered as Do', () => {
  pads = [pad(0)];
  press(pads[0]!, 0);
  const first = input.poll();
  expect(first.joinRequests).toEqual(['pad0']);
  input.assign('pad0', 0);
  const second = input.poll();
  expect(second.slots[0].pressed.size).toBe(0);
  expect(second.joinRequests).toEqual([]);
});

test('stick: small movements are ignored, full diagonals are not faster', () => {
  pads = [pad(0)];
  input.assign('pad0', 0);
  pads[0]!.axes = [0.15, 0.1];
  expect(input.poll().slots[0]).toMatchObject({ x: 0, z: 0 });
  pads[0]!.axes = [1, 1];
  const { x, z } = input.poll().slots[0];
  expect(Math.hypot(x, z)).toBeCloseTo(1);
  pads[0]!.axes = [0, -0.6];
  expect(input.poll().slots[0].z).toBeLessThan(-0.3);
});

test('the D-pad and all buttons work', () => {
  pads = [pad(0)];
  input.assign('pad0', 0);
  for (const button of [0, 1, 4, 5, 9, 15]) press(pads[0]!, button);
  const slot = input.poll().slots[0];
  expect(slot.x).toBe(1);
  expect([...slot.pressed].sort()).toEqual(['do', 'hop', 'next', 'pause', 'prev']);
});

test('keyboard B is a second player', () => {
  input.assign('keysA', 0);
  input.assign('keysB', 1);
  key('keydown', 'KeyW');
  key('keydown', 'ArrowRight');
  key('keydown', 'ShiftRight');
  const { slots } = input.poll();
  expect(slots[0]).toMatchObject({ x: 0, z: -1 });
  expect(slots[1]).toMatchObject({ x: 1, z: 0 });
  expect(slots[1].pressed.has('hop')).toBe(true);
});

test('a controller that dies is reported once and its character stands still', () => {
  pads = [pad(0)];
  input.assign('pad0', 0);
  pads[0]!.axes = [1, 0];
  input.poll();
  pads = [null];
  const result = input.poll();
  expect(result.lost).toEqual([0]);
  expect(result.slots[0]).toMatchObject({ connected: false, x: 0, z: 0 });
  expect(input.poll().lost).toEqual([]);
});

test('the same controller coming back resumes by itself', () => {
  pads = [pad(0)];
  input.assign('pad0', 0);
  pads = [null];
  input.poll();
  pads = [pad(0)];
  expect(input.poll().resumed).toEqual([0]);
  expect(input.poll().slots[0].connected).toBe(true);
});

test('another device takes over a lost character by pressing Do', () => {
  pads = [pad(0)];
  input.assign('pad0', 0);
  pads = [null];
  input.poll();
  key('keydown', 'Enter');
  const result = input.poll();
  expect(result).toMatchObject({ resumed: [0], joinRequests: [] });
  expect(result.slots[0]).toMatchObject({ device: 'keysB', connected: true });
  expect(result.slots[0].pressed.size).toBe(0);
});

test('a third device is ignored while both slots are in use', () => {
  input.assign('keysA', 0);
  input.assign('keysB', 1);
  pads = [pad(0)];
  press(pads[0]!, 0);
  expect(input.poll().joinRequests).toEqual([]);
});

test('a released slot can be joined again', () => {
  input.assign('keysA', 0);
  input.release(0);
  key('keydown', 'KeyE');
  expect(input.poll().joinRequests).toEqual(['keysA']);
});

test('losing window focus lets go of every key', () => {
  input.assign('keysA', 0);
  key('keydown', 'KeyD');
  target.dispatchEvent(new Event('blur'));
  expect(input.poll().slots[0].x).toBe(0);
});

test('typing a name moves nobody and keeps the keys for the text field', () => {
  input.assign('keysA', 0);
  key('keydown', 'KeyD');
  input.setTyping(true);
  expect(key('keydown', 'KeyE').defaultPrevented).toBe(false);
  expect(input.poll().slots[0]).toMatchObject({ x: 0, pressed: new Set() });
  input.setTyping(false);
  expect(key('keydown', 'Space').defaultPrevented).toBe(true);
});

test('browser shortcuts such as Ctrl+R stay with the browser', () => {
  input.assign('keysA', 0);
  expect(key('keydown', 'KeyR', { ctrlKey: true }).defaultPrevented).toBe(false);
  expect(input.poll().slots[0].pressed.size).toBe(0);
});

test('changed keys work at once and the old ones no longer do', () => {
  let keys = defaultKeys();
  input = new InputManager(target, () => [], () => keys);
  input.assign('keysB', 1);
  keys = rebind(keys, 'keysB', 'hop', 'Backspace');
  key('keydown', 'ShiftRight');
  expect(input.poll().slots[1].pressed.size).toBe(0);
  expect(key('keydown', 'Backspace').defaultPrevented).toBe(true);
  expect([...input.poll().slots[1].pressed]).toEqual(['hop']);
});

test('while a new key is being chosen, keys do nothing else', () => {
  input.assign('keysA', 0);
  key('keydown', 'KeyE');
  input.poll();
  const chosen: string[] = [];
  input.captureKey((code) => chosen.push(code));
  key('keydown', 'KeyE', { repeat: true });
  key('keydown', 'KeyD');
  expect(chosen).toEqual(['KeyD']);
  expect(input.poll().slots[0]).toMatchObject({ x: 0, pressed: new Set() });
  input.captureKey(null);
  key('keydown', 'KeyE');
  expect(input.poll().slots[0].pressed.has('do')).toBe(true);
});

test('every device is visible before anyone has joined, for the title screen', () => {
  key('keydown', 'Enter');
  expect(input.poll().devices.find((d) => d.id === 'keysB')!.pressed.has('do')).toBe(true);
});
