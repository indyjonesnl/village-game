// @vitest-environment jsdom
import { beforeEach, expect, test, vi } from 'vitest';
import { FullScreen } from './fullscreen';

let refuse: boolean;
let element: Element | null;
const lock = vi.fn(async () => {});

beforeEach(() => {
  refuse = false;
  element = null;
  lock.mockClear();
  Object.defineProperty(document, 'fullscreenEnabled', { value: true, configurable: true });
  Object.defineProperty(document, 'fullscreenElement', { get: () => element, configurable: true });
  document.documentElement.requestFullscreen = async () => {
    if (refuse) throw new TypeError('needs a click');
    element = document.documentElement;
  };
  document.exitFullscreen = async () => void (element = null);
  Object.defineProperty(navigator, 'keyboard', { value: { lock, unlock() {} }, configurable: true });
});

test('goes to the full screen and back, and keeps Esc for the game', async () => {
  const screen = new FullScreen(document);
  expect(screen.state).toBe('off');
  await screen.toggle();
  expect(screen.state).toBe('on');
  expect(lock).toHaveBeenCalledWith(expect.arrayContaining(['Escape']));
  await screen.toggle();
  expect(screen.state).toBe('off');
});

test('when the browser wants a click or key first, the next one does it, once', async () => {
  const screen = new FullScreen(document);
  refuse = true;
  await screen.toggle();
  expect(screen.state).toBe('waiting');
  refuse = false;
  window.dispatchEvent(new Event('pointerup'));
  await vi.waitFor(() => expect(screen.state).toBe('on'));
  await screen.toggle();
  window.dispatchEvent(new Event('pointerup'));
  await Promise.resolve();
  expect(screen.state).toBe('off');
});

test('choosing it again while waiting gives up', async () => {
  const screen = new FullScreen(document);
  refuse = true;
  await screen.toggle();
  await screen.toggle();
  expect(screen.state).toBe('off');
});

test('some browsers have no full screen', () => {
  Object.defineProperty(document, 'fullscreenEnabled', { value: undefined, configurable: true });
  expect(new FullScreen(document).possible).toBe(false);
});
