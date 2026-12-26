import './ui/style.css';
import { App } from './app';
import { AudioEngine } from './audio/engine';
import { StayAwake } from './awake';
import { soundFor } from './audio/sounds';
import { TEXT } from './data/en';
import { FullScreen } from './fullscreen';
import { InputManager } from './input/manager';
import { PortraitStudio } from './render/portraits';
import { QualityControl } from './render/quality';
import { VillageScene } from './render/scene';
import { acquireWindowLock } from './save/session';
import { SaveStore } from './save/store';
import { daylight } from './render/daylight';
import { musicNear } from './sim/house';
import { Settings } from './settings';
import { stayOnPage } from './stayOnPage';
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
  stayOnPage(window);
  if (!(await acquireWindowLock())) return showMessage('home', TEXT.alreadyOpen);
  const scene = makeScene();
  if (!scene) return showMessage('sad', TEXT.noGraphics);
  const store = await SaveStore.open().catch((error: unknown) => {
    console.warn('No storage', error);
    return null;
  });
  const settings = new Settings();
  const input = new InputManager(window, () => navigator.getGamepads(), () => settings.keys);
  const app = new App({ root, scene, input, store, settings, portraits: new PortraitStudio(), graphicsCard: scene.graphicsCard, fullScreen: new FullScreen(document) });
  const audio = new AudioEngine(settings);
  const quality = new QualityControl();

  // Missing in older browsers and on plain http addresses.
  const awake = new StayAwake(navigator.wakeLock as WakeLock | undefined);

  app.onAnyPress = () => audio.unlock();
  app.onPlaying = () => awake.played(performance.now());
  window.addEventListener('pointerdown', () => audio.unlock());
  app.onSound = (name) => audio.play(name);
  app.onEvents = (events) => {
    for (const event of events) {
      audio.play(soundFor(event));
      if (event.type === 'greeted') audio.babble(event.villager);
    }
  };

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return audio.wake();
    void app.save();
    audio.sleep();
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
  let last = 0;
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    awake.update(now, !document.hidden);
    // The graphics card can be taken away for a moment; wait until it is back.
    if (scene.contextLost) return;
    if (last && quality.record(now - last)) scene.setQuality(quality.level);
    last = now;
    app.frame(now);
    audio.update(daylight(app.world.clock).lamps, musicNear(app.world));
  };
  await app.showTitle();
  requestAnimationFrame(frame);
}

void start();
