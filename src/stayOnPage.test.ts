// @vitest-environment jsdom
import { beforeAll, expect, test, vi } from 'vitest';
import { stayOnPage } from './stayOnPage';

beforeAll(() => stayOnPage(window));

const send = (event: Event) => {
  document.body.dispatchEvent(event);
  return event.defaultPrevented;
};
const key = (code: string, extra: KeyboardEventInit = {}) => send(new KeyboardEvent('keydown', { code, key: code, bubbles: true, cancelable: true, ...extra }));
const mouse = (type: string, button: number) => send(new MouseEvent(type, { button, bubbles: true, cancelable: true }));

test('keys and mouse buttons that mean "previous page" do nothing', () => {
  expect(key('ArrowLeft', { altKey: true })).toBe(true);
  expect(key('ArrowRight', { altKey: true })).toBe(true);
  expect(key('BrowserBack')).toBe(true);
  expect(key('', { key: 'GoBack' })).toBe(true);
  expect(mouse('mousedown', 3)).toBe(true);
  expect(mouse('mouseup', 3)).toBe(true);
});

test('other keys and buttons are left alone', () => {
  expect(key('ArrowLeft')).toBe(false);
  expect(key('KeyR', { ctrlKey: true })).toBe(false);
  expect(mouse('mousedown', 0)).toBe(false);
});

test('going back by any other way returns to the game', async () => {
  key('KeyE');
  const { length } = history;
  key('KeyE');
  expect(history.length, 'one page in between is enough').toBe(length);
  expect(history.state).toMatchObject({ playing: true });
  const forward = vi.spyOn(history, 'forward');
  history.back();
  await vi.waitFor(() => expect(forward).toHaveBeenCalledTimes(1));
  await vi.waitFor(() => expect(history.state).toMatchObject({ playing: true }));
});
