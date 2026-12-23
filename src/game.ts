import type { InputManager } from './input/manager';
import { FixedLoop } from './loop';
import type { VillageScene } from './render/scene';
import { type Command, type GameEvent, step } from './sim/step';
import type { Slot, World } from './sim/types';

/** Connects input, rules and picture. */
export class Game {
  readonly loop: FixedLoop;
  private readonly queue: Command[] = [];
  private readonly listeners: ((events: GameEvent[]) => void)[] = [];
  /** Which players' input goes to the village; menus take over the rest. */
  acceptsInput: (slot: Slot) => boolean = () => true;
  onFrame: (seconds: number) => void = () => {};

  constructor(
    public world: World,
    readonly scene: VillageScene,
    readonly input: InputManager,
  ) {
    this.loop = new FixedLoop(
      () => this.step(),
      (seconds) => this.draw(seconds),
    );
    this.loop.paused = true;
  }

  send(command: Command): void {
    this.queue.push(command);
  }

  onEvents(listener: (events: GameEvent[]) => void): void {
    this.listeners.push(listener);
  }

  /** Slots being played, left to right. */
  slots(): Slot[] {
    return this.world.players.map((p) => p.slot).sort();
  }

  private moves: Command[] = [];

  /** Turns this frame's input into commands. */
  control(slots: ReturnType<InputManager['poll']>['slots']): void {
    this.moves = [];
    slots.forEach((state, index) => {
      const slot = index as Slot;
      if (state.device === null || !this.acceptsInput(slot)) return;
      if (state.x || state.z) this.moves.push({ type: 'move', slot, x: state.x, z: state.z });
      if (state.pressed.has('do')) this.send({ type: 'do', slot });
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

  private draw(seconds: number): void {
    this.scene.update(this.world, seconds);
    this.onFrame(seconds);
    this.scene.draw(this.slots());
  }
}
