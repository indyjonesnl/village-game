import type { InputFrame, InputManager } from './input/manager';
import { FixedLoop } from './loop';
import { type Command, type GameEvent, step } from './sim/step';
import type { Slot, World } from './sim/types';

/** What the game needs from the picture. */
export interface DrawTarget {
  onEvent(event: GameEvent): void;
  update(world: World, seconds: number): void;
  draw(viewers: Slot[]): void;
  takePicture(): string;
  screenPosition(slot: Slot, x: number, y: number, z: number): { x: number; y: number } | null;
  everyoneWaves?(): void;
}

/** Connects input, rules and picture. */
export class Game {
  readonly loop: FixedLoop;
  /** Which players' input goes to the village; menus take over the rest. */
  acceptsInput: (slot: Slot) => boolean = () => true;
  /** Who gets a part of the screen, left to right. */
  viewers: () => Slot[] = () => this.world.players.map((p) => p.slot).sort();
  private readonly queue: Command[] = [];
  private readonly listeners: ((events: GameEvent[]) => void)[] = [];
  private moves: Command[] = [];

  constructor(
    public world: World,
    private readonly scene: DrawTarget,
    readonly input: InputManager,
  ) {
    this.loop = new FixedLoop(
      () => this.step(),
      (seconds) => {
        this.scene.update(this.world, seconds);
        this.scene.draw(this.viewers());
      },
    );
    this.loop.paused = true;
  }

  send(command: Command): void {
    this.queue.push(command);
  }

  onEvents(listener: (events: GameEvent[]) => void): void {
    this.listeners.push(listener);
  }

  /** Turns this frame's input into commands, for the players who are free to move. */
  control(slots: InputFrame['slots'], free: boolean[]): void {
    this.moves = [];
    slots.forEach((state, index) => {
      const slot = index as Slot;
      if (state.device === null || !free[slot] || !this.acceptsInput(slot)) return;
      if (state.x || state.z) this.moves.push({ type: 'move', slot, x: state.x, z: state.z });
      if (state.pressed.has('do')) this.send({ type: 'do', slot });
      else if (state.held.has('do') && (state.x || state.z)) this.moves.push({ type: 'layFence', slot });
      if (state.pressed.has('hop')) this.send({ type: 'hop', slot });
      if (state.pressed.has('prev')) this.send({ type: 'cycle', slot, dir: -1 });
      if (state.pressed.has('next')) this.send({ type: 'cycle', slot, dir: 1 });
    });
  }

  /** One step of the rules with everything the players asked for. */
  step(): void {
    const events = step(this.world, [...this.moves, ...this.queue.splice(0)]);
    for (const event of events) this.scene.onEvent(event);
    if (events.length) for (const listener of this.listeners) listener(events);
  }
}
