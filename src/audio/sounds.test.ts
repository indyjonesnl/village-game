import { expect, test, vi } from 'vitest';
import type { GameEvent } from '../sim/step';
import { AudioEngine } from './engine';
import { SOUNDS, soundFor } from './sounds';

const EVENTS: GameEvent[] = [
  { type: 'planted', slot: 0, tiles: [0] }, { type: 'watered', slot: 0, tiles: [0] },
  { type: 'harvested', slot: 0, tile: 0, crop: 'carrot', golden: false, extra: false },
  { type: 'harvested', slot: 0, tile: 0, crop: 'carrot', golden: true, extra: true },
  { type: 'sold', slot: 0, coins: 5 }, { type: 'bought', slot: 0, item: 'sunflower' }, { type: 'soldBack', slot: 0, item: 'sunflower' },
  { type: 'ideaBought', slot: 0, id: 'bigCan' }, { type: 'sprinklerPlaced', slot: 0, tile: 0 }, { type: 'sprinklerPicked', slot: 0, tile: 0 },
  { type: 'partyTomorrow', season: 'spring' }, { type: 'party', season: 'spring' }, { type: 'eggFound', slot: 0, x: 0, z: 0, found: 1 }, { type: 'allEggs' }, { type: 'eggsLeft', slot: 0 },
  { type: 'rocketsWait', slot: 0 }, { type: 'rocket', slot: 0, color: 0 }, { type: 'soupAdded', slot: 0, crop: 'carrot', kinds: 1 }, { type: 'soupEaten', slot: 0 },
  { type: 'hung', slot: 0, kind: 0 }, { type: 'parcelOpened', slot: 0, present: 'bench', x: 0, z: 0 },
  { type: 'openMenu', slot: 0, menu: 'shop' }, { type: 'greeted', slot: 0, villager: 'child', hint: 'sell' },
  { type: 'waved', slot: 0 }, { type: 'hopped', slot: 0 }, { type: 'wentToBed', slot: 0 }, { type: 'morning' }, { type: 'rain' }, { type: 'newSeason', season: 'winter' },
  { type: 'animalBought', slot: 0, animal: 1, kind: 'chicken' }, { type: 'petted', slot: 0, animal: 1, kind: 'bunny' }, { type: 'petted', slot: 0, animal: 1, kind: 'capybara' },
  { type: 'fed', slot: 0, animal: 1, kind: 'bunny', favourite: true }, { type: 'animalComes', slot: 0, animal: 1, kind: 'bunny' },
  { type: 'animalStays', slot: 0, animal: 1, kind: 'bunny' }, { type: 'animalReturned', slot: 0, animal: 1, kind: 'bunny' },
  { type: 'fencePlaced', slot: 0, gx: 0, gz: 0 }, { type: 'fencePicked', slot: 0, gx: 0, gz: 0 }, { type: 'collected', slot: 0, good: 'egg', golden: false, x: 0, z: 0 },
  { type: 'decoBought', slot: 0, kind: 'bench' }, { type: 'decoReturned', slot: 0, kind: 'bench' }, { type: 'decoPlaced', slot: 0, deco: 1, kind: 'bench', x: 0, z: 0 },
  { type: 'decoTaken', slot: 0, kind: 'bench', x: 0, z: 0 }, { type: 'decoPainted', slot: 0, x: 0, z: 0, color: 1 }, { type: 'satDown', slot: 0 },
  { type: 'cosier', kind: 'bench', hearts: 1 }, { type: 'giftPiece', kind: 'gnome' },
  { type: 'gifted', slot: 0, villager: 'child', favourite: true }, { type: 'wishGranted', slot: 0, villager: 'child', coins: 5, present: 'bench' }, { type: 'heart', villager: 'child', hearts: 1 },
  { type: 'friendsHelped', helps: ['can'] }, { type: 'baking', slot: 0, id: 'bread' }, { type: 'bakeReady', id: 'bread' }, { type: 'bakeTaken', slot: 0, items: ['bread'], golden: false },
  { type: 'animalPainted', slot: 0, animal: 1, kind: 'bunny' },
  { type: 'wentIn', slot: 0 }, { type: 'wentOut', slot: 0 }, { type: 'switched', slot: 0, deco: 1, kind: 'floorLamp', on: true }, { type: 'played', slot: 0, x: 0, z: 0, tune: 2 }, { type: 'hugged', slot: 0, x: 0, z: 0 },
  { type: 'restyled', slot: 0, room: 0, part: 'wall', bought: true },
  { type: 'farmGrown', slot: 0, part: 'field', x: 0, z: 0 }, { type: 'farmPainted', slot: 0, part: 'roof' },
  { type: 'travelled', slot: 0, to: 'beach' }, { type: 'cast', slot: 0, x: 0, z: 0 }, { type: 'fishBites', slot: 0, x: 0, z: 0 }, { type: 'fishAway', slot: 0, x: 0, z: 0 },
  { type: 'found', slot: 0, id: 'crab', golden: false, first: true, x: 0, z: 0 }, { type: 'donated', slot: 0, id: 'crab', count: 1 },
  { type: 'flowerBought', slot: 0, kind: 'redFlower' }, { type: 'flowerReturned', slot: 0, kind: 'redFlower' }, { type: 'flowerPlanted', slot: 0, kind: 'redFlower', x: 0, z: 0 }, { type: 'flowerPicked', slot: 0, kind: 'redFlower', x: 0, z: 0 },
  { type: 'flowerTaken', slot: 0, kind: 'redFlower', x: 0, z: 0 }, { type: 'flowersWatered', slot: 0, at: [] }, { type: 'flowersMixed', flowers: [] }, { type: 'bouquetTied', slot: 0, id: 'bouquet' }, { type: 'lessonDone', slot: 0, game: 'tune', stars: 1 },
  { type: 'netMissed', slot: 0, x: 0, z: 0 }, { type: 'knocked', slot: 0, tree: 0, x: 0, z: 0, log: false }, { type: 'knocked', slot: 0, tree: 0, x: 0, z: 0, log: true }, { type: 'foraged', slot: 0, id: 'berries', x: 0, z: 0 },
  { type: 'mined', slot: 0, rock: 0, x: 0, z: 0, stone: false }, { type: 'mined', slot: 0, rock: 0, x: 0, z: 0, stone: true }, { type: 'rode', slot: 0 }, { type: 'crafted', slot: 0, id: 'well' },
  { type: 'cartCame', slot: 0, x: 0, z: 0, crops: 0 }, { type: 'cartCame', slot: 0, x: 0, z: 0, crops: 3 },
  { type: 'sledging', slot: 0 }, { type: 'gotStar', slot: 0, x: 0, z: 0 }, { type: 'bumped', slot: 0, x: 0, z: 0 }, { type: 'slid', slot: 0, stars: 1, coins: 6 }, { type: 'snowballStuck', slot: 0, spot: 0, x: 0, z: 0 }, { type: 'snowmanMade', slot: 0, spot: 0, x: 0, z: 0 },
  { type: 'bathed', slot: 0, animal: 1 }, { type: 'wildWish', slot: 0, kind: 'fox', x: 0, z: 0 }, { type: 'wildPetted', slot: 0, kind: 'penguin', x: 0, z: 0 }, { type: 'wildFed', slot: 0, kind: 'fox', trust: 1, x: 0, z: 0 }, { type: 'animalJoined', slot: 0, animal: 1, kind: 'fox' }, { type: 'villageFull', slot: 0 },
  { type: 'travelled', slot: 0, to: 'reef' }, { type: 'opened', slot: 0, chest: 0, x: 0, z: 0 }, { type: 'shaken', slot: 0, palm: 0, x: 0, z: 0, fruit: null }, { type: 'shaken', slot: 0, palm: 0, x: 0, z: 0, fruit: 'banana' }, { type: 'wildPetted', slot: 0, kind: 'parrot', x: 0, z: 0 }, { type: 'wildPetted', slot: 0, kind: 'turtle', x: 0, z: 0 },
  { type: 'admired', slot: 0, id: 'crab' }, { type: 'donations', slot: 0, coins: 4 }, { type: 'ate', slot: 0, id: 'bread', table: 0 },
  { type: 'gift', hat: 'partyHat' }, { type: 'villagerArrived', id: 'newcomer' },
];

/** Just enough of the browser's sound system to count what plays. */
function fakeAudio() {
  const started: { stop: () => void; source: { loop: boolean } }[] = [];
  const param = () => ({ value: 0, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), setTargetAtTime: vi.fn() });
  const node = () => ({ connect: vi.fn((to: unknown) => to), disconnect: vi.fn(), gain: param(), frequency: param(), Q: param(), type: '' });
  const source = () => {
    const self = { ...node(), buffer: null, loop: false, onended: null as null | (() => void), stop: vi.fn(), start: () => started.push({ stop: () => self.onended?.(), source: self }) };
    return self;
  };
  const context = {
    currentTime: 0, sampleRate: 8000, state: 'running', destination: {}, resume: vi.fn(async () => {}), suspend: vi.fn(async () => {}),
    createGain: node, createBiquadFilter: node, createOscillator: source, createBufferSource: source,
    createBuffer: (_: number, length: number) => ({ getChannelData: () => new Float32Array(length) }),
  };
  return { context: context as unknown as AudioContext, started };
}
const volumes = { music: 0.4, sound: 0.7 };

test('everything that happens can be heard, and golden sounds special', () => {
  for (const event of EVENTS) expect(SOUNDS[soundFor(event)], event.type).toBeDefined();
  expect(soundFor(EVENTS[2]!)).not.toBe(soundFor(EVENTS[3]!));
});

test('before the first button press there is silence, not an error', () => {
  const make = vi.fn(() => fakeAudio().context);
  const audio = new AudioEngine(volumes, make);
  audio.play('coins');
  audio.babble('child');
  audio.update(false);
  expect(make).not.toHaveBeenCalled();
});

test('a browser without sound still plays the game', () => {
  const audio = new AudioEngine(volumes, () => {
    throw new Error('no sound card');
  });
  audio.unlock();
  audio.play('coins');
});

test('at most 12 sounds at once, and room again when they end', () => {
  const { context, started } = fakeAudio();
  const audio = new AudioEngine({ music: 0, sound: 1 }, () => context);
  audio.unlock();
  for (let i = 0; i < 50; i++) audio.play('hop');
  expect(started).toHaveLength(12);
  for (const sound of started) sound.stop();
  audio.play('hop');
  expect(started).toHaveLength(13);
});

test('a long rustle of rain does not stop halfway', () => {
  const { context, started } = fakeAudio();
  const audio = new AudioEngine({ music: 0, sound: 1 }, () => context);
  audio.unlock();
  audio.play('rain');
  // One second of noise is kept, so it has to go round.
  expect(started[0]!.source.loop).toBe(true);
});

test('while the browser still blocks sound nothing piles up', () => {
  const { context, started } = fakeAudio();
  Object.assign(context, { state: 'suspended' });
  const audio = new AudioEngine({ music: 0, sound: 1 }, () => context);
  audio.unlock();
  for (let i = 0; i < 20; i++) audio.play('hop');
  audio.babble('child');
  expect(started).toHaveLength(0);
});

test('at volume zero nothing is started', () => {
  const { context, started } = fakeAudio();
  const audio = new AudioEngine({ music: 0, sound: 0 }, () => context);
  audio.unlock();
  audio.play('coins');
  audio.update(false);
  expect(started).toHaveLength(0);
});
