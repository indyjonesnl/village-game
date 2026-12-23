import './ui/style.css';
import { App } from './app';
import { TEXT } from './data/en';
import { InputManager } from './input/manager';
import { PortraitStudio } from './render/portraits';
import { VillageScene } from './render/scene';
import { acquireWindowLock } from './save/session';
import { SaveStore } from './save/store';
import { Settings } from './settings';
import { el, picture } from './ui/dom';
import { icon, type IconName } from './ui/icons';

const root = document.querySelector<HTMLElement>('#overlay')!;

function showMessage(name: IconName, text: string) {
  root.replaceChildren(el('div', 'panel message-page', picture(icon(name)), el('span', 'label', text)));
}

function makeScene(): VillageScene | null {
  try {
    return new VillageScene(document.querySelector<HTMLCanvasElement>('#view')!);
  } catch (error) {
    console.warn(error);
    return null;
  }
}

async function start() {
  if (!(await acquireWindowLock())) return showMessage('home', TEXT.alreadyOpen);
  const scene = makeScene();
  if (!scene) return showMessage('sad', TEXT.noGraphics);
  const store = await SaveStore.open().catch((error: unknown) => {
    console.warn('No storage', error);
    return null;
  });
  const input = new InputManager(window, () => navigator.getGamepads());
  const settings = new Settings();
  const app = new App({ root, scene, input, store, settings, portraits: new PortraitStudio() });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void app.save();
  });
  if (new URLSearchParams(location.search).has('test')) {
    Object.assign(window, {
      __village: {
        world: () => app.world,
        advance: (steps: number) => {
          for (let i = 0; i < steps; i++) app.game.step();
        },
        calls: () => scene.renderer.info.render.calls,
      },
    });
  }
  const frame = (now: number) => {
    app.frame(now);
    requestAnimationFrame(frame);
  };
  await app.showTitle();
  requestAnimationFrame(frame);
}

void start();
