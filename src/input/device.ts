export type DeviceId = 'keysA' | 'keysB' | `pad${number}`;
export type Button = 'do' | 'hop' | 'prev' | 'next' | 'pause';

export interface DeviceState {
  id: DeviceId;
  x: number;
  z: number;
  /** Buttons that went down since the last poll. */
  pressed: Set<Button>;
  /** Buttons that are down right now. */
  held: Set<Button>;
}
