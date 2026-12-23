import './style.css';
import { randomAvatar } from './data/avatars';
import { Game } from './game';
import { InputManager } from './input/manager';
import { VillageScene } from './render/scene';
import type { Slot } from './sim/types';
import { createWorld } from './sim/world';

const scene = new VillageScene(document.querySelector<HTMLCanvasElement>('#view')!);
const input = new InputManager(window, () => navigator.getGamepads());
const game = new Game(createWorld(Date.now()), scene, input);

if (new URLSearchParams(location.search).has('test')) {
  Object.assign(window, {
    __village: {
      world: () => game.world,
      advance: (steps: number) => {
        for (let i = 0; i < steps; i++) game.step();
      },
      calls: () => scene.renderer.info.render.calls,
    },
  });
}

function frame(now: number) {
  const state = input.poll();
  for (const device of state.joinRequests) {
    const slot = ([0, 1] as Slot[]).find((s) => !game.slots().includes(s));
    if (slot === undefined) break;
    input.assign(device, slot);
    game.send({ type: 'join', slot, avatar: randomAvatar(Math.random, crypto.randomUUID()) });
    game.loop.paused = false;
  }
  game.control(state.slots);
  game.loop.frame(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
