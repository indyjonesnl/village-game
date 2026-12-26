const BACK_KEYS = ['BrowserBack', 'BrowserForward', 'GoBack', 'GoForward'];
const BACK_BUTTONS = [3, 4];

/**
 * Some controllers, such as the one of a Steam Deck, send "previous page" to the browser with their B button.
 * That may never throw a child out of the village.
 */
export function stayOnPage(window: Window): void {
  const { history } = window;
  const onKey = (event: KeyboardEvent) => {
    const arrow = event.altKey && (event.code === 'ArrowLeft' || event.code === 'ArrowRight');
    if (arrow || BACK_KEYS.includes(event.code) || BACK_KEYS.includes(event.key)) event.preventDefault();
  };
  const onMouse = (event: MouseEvent) => {
    if (BACK_BUTTONS.includes(event.button)) event.preventDefault();
  };
  window.addEventListener('keydown', onKey, true);
  for (const type of ['mousedown', 'mouseup', 'auxclick'] as const) window.addEventListener(type, onMouse, true);

  // For every other way back there is a page in between, from which the game returns at once.
  // Browsers skip such a page when it was made before anyone touched the game.
  const playing = () => (history.state as { playing?: boolean } | null)?.playing === true;
  const arm = () => {
    if (!playing()) history.pushState({ playing: true }, '');
  };
  for (const type of ['keydown', 'pointerup'] as const) window.addEventListener(type, arm, { capture: true, once: true });
  window.addEventListener('gamepadconnected', arm, { once: true });
  window.addEventListener('popstate', () => {
    if (!playing()) history.forward();
  });
}
