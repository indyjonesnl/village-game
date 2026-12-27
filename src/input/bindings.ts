import type { Button, DeviceId } from './device';

export type KeyboardId = 'keysA' | 'keysB';
export type Action = 'up' | 'down' | 'left' | 'right' | Button;
/** One key (by its place on the keyboard) for every action. */
export type KeySet = Record<Action, string>;
export type Keys = Record<KeyboardId, KeySet>;

export const KEYBOARDS: KeyboardId[] = ['keysA', 'keysB'];
export const ACTIONS: Action[] = ['up', 'down', 'left', 'right', 'do', 'hop', 'prev', 'next', 'pause'];

export const defaultKeys = (): Keys => ({
  keysA: { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', do: 'KeyE', hop: 'Space', prev: 'KeyQ', next: 'KeyR', pause: 'Escape' },
  keysB: { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', do: 'Enter', hop: 'ShiftRight', prev: 'Comma', next: 'Period', pause: 'Escape' },
});

/** The Xbox names; these cannot be changed. */
export const PAD_NAMES: Record<Action, string> = { up: '↑', down: '↓', left: '←', right: '→', do: 'A', hop: 'B', prev: 'LB', next: 'RB', pause: '☰' };
/** Do on any controller, for when it is not known yet which one it is: Xbox and PlayStation. */
export const ANY_PAD_DO = 'A / ✕';

const RESERVED = /^(F\d+|Meta.*|Control.*|Alt.*|OS.*|Fn.*|Tab|CapsLock|NumLock|ScrollLock|ContextMenu|PrintScreen|Power|Sleep|WakeUp|Audio.*|Media.*|Browser.*|Launch.*|Unidentified|)$/;
/** Keys that the browser or the computer needs stay out of the game. */
export const canBind = (code: string): boolean => !RESERVED.test(code);

/** Gives an action a new key. Whoever had that key gets the old one, so no action is ever without. */
export function rebind(keys: Keys, keyboard: KeyboardId, action: Action, code: string): Keys {
  const next: Keys = { keysA: { ...keys.keysA }, keysB: { ...keys.keysB } };
  const old = next[keyboard][action];
  for (const id of KEYBOARDS)
    for (const other of ACTIONS) {
      // Pause is for everybody, so both players may use one key for it.
      const shared = action === 'pause' && other === 'pause';
      if (next[id][other] === code && !shared) next[id][other] = old;
    }
  next[keyboard][action] = code;
  // The old key may still pause for the other player while someone else just got it: then pause moves for both.
  const taken = KEYBOARDS.some((id) => ACTIONS.some((other) => other !== 'pause' && next[id][other] === old));
  if (action === 'pause' && taken) for (const id of KEYBOARDS) if (next[id].pause === old) next[id].pause = code;
  return next;
}

/** Checks remembered keys; anything odd gives the usual keys. */
export function readKeys(stored: unknown): Keys {
  const keys = defaultKeys();
  const seen = new Map<string, Action>();
  for (const id of KEYBOARDS)
    for (const action of ACTIONS) {
      const code = (stored as Partial<Keys> | null)?.[id]?.[action];
      if (typeof code !== 'string' || !canBind(code)) return defaultKeys();
      if (seen.has(code) && !(action === 'pause' && seen.get(code) === 'pause')) return defaultKeys();
      seen.set(code, action);
      keys[id][action] = code;
    }
  return keys;
}

const NAMES: Record<string, string> = {
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Enter: 'Enter', Escape: 'Esc', ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift',
  Comma: ',', Period: '.', Slash: '/', Backslash: '\\', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=',
  Backquote: '`', IntlBackslash: '<', NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num *', NumpadDivide: 'Num /',
  NumpadDecimal: 'Num .', NumpadEnter: 'Num Enter', PageUp: 'Page Up', PageDown: 'Page Down',
};

export const keyName = (code: string): string => NAMES[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');

/** What is printed on the button of this device. */
export function buttonName(keys: Keys, device: DeviceId | null, action: Action): string {
  return device === 'keysA' || device === 'keysB' ? keyName(keys[device][action]) : PAD_NAMES[action];
}
