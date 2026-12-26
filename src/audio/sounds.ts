import type { GameEvent } from '../sim/step';

/** One tone: from one pitch to another, or a puff of noise. */
export interface Note {
  wave: OscillatorType | 'noise';
  from: number;
  to?: number;
  at: number;
  length: number;
  gain: number;
}

const tune = (wave: Note['wave'], pitches: number[], gap: number, length: number, gain: number): Note[] =>
  pitches.map((from, i) => ({ wave, from, at: i * gap, length, gain }));

export const SOUNDS = {
  plant: [{ wave: 'sine', from: 220, to: 330, at: 0, length: 0.12, gain: 0.5 }],
  water: [{ wave: 'noise', from: 1800, to: 700, at: 0, length: 0.5, gain: 0.35 }, ...tune('sine', [900, 1150, 1000], 0.1, 0.07, 0.12)],
  harvest: [{ wave: 'triangle', from: 300, to: 620, at: 0, length: 0.13, gain: 0.5 }, { wave: 'sine', from: 780, at: 0.1, length: 0.15, gain: 0.3 }],
  golden: tune('triangle', [523, 659, 784, 1047, 1319], 0.08, 0.35, 0.4),
  coins: tune('square', [988, 1319, 988, 1319, 1568], 0.07, 0.12, 0.12),
  buy: tune('square', [784, 1047], 0.08, 0.12, 0.12),
  back: tune('square', [1047, 784], 0.08, 0.12, 0.12),
  idea: tune('triangle', [392, 523, 659, 784, 1047], 0.11, 0.45, 0.4),
  place: [{ wave: 'sine', from: 180, to: 120, at: 0, length: 0.15, gain: 0.6 }, ...tune('sine', [1200, 1500], 0.12, 0.08, 0.15)],
  pick: [{ wave: 'sine', from: 160, to: 360, at: 0, length: 0.14, gain: 0.5 }],
  open: tune('sine', [523, 698], 0.06, 0.1, 0.25),
  hello: tune('triangle', [440, 554], 0.09, 0.12, 0.25),
  hop: [{ wave: 'sine', from: 280, to: 640, at: 0, length: 0.18, gain: 0.35 }],
  sleep: tune('sine', [523, 440, 349, 262], 0.22, 0.5, 0.3),
  morning: tune('triangle', [392, 440, 523, 659], 0.16, 0.4, 0.3),
  rain: [{ wave: 'noise', from: 2600, to: 3000, at: 0, length: 2.6, gain: 0.12 }, ...tune('sine', [1175, 988, 1319, 1047], 0.35, 0.09, 0.1)],
  season: tune('triangle', [523, 659, 784, 659, 880, 1047], 0.17, 0.5, 0.35),
  cluck: [{ wave: 'square', from: 620, to: 880, at: 0, length: 0.07, gain: 0.14 }, { wave: 'square', from: 700, to: 480, at: 0.11, length: 0.12, gain: 0.14 }],
  squeak: [{ wave: 'sine', from: 1100, to: 1500, at: 0, length: 0.08, gain: 0.25 }, { wave: 'sine', from: 1300, to: 1700, at: 0.12, length: 0.09, gain: 0.25 }],
  hum: [{ wave: 'triangle', from: 240, to: 330, at: 0, length: 0.22, gain: 0.4 }, { wave: 'triangle', from: 330, to: 260, at: 0.24, length: 0.3, gain: 0.35 }],
  honk: [{ wave: 'square', from: 420, to: 340, at: 0, length: 0.12, gain: 0.13 }, { wave: 'square', from: 460, to: 330, at: 0.17, length: 0.18, gain: 0.13 }],
  yip: [{ wave: 'triangle', from: 700, to: 1050, at: 0, length: 0.08, gain: 0.35 }, { wave: 'triangle', from: 950, to: 620, at: 0.1, length: 0.12, gain: 0.3 }],
  squawk: [{ wave: 'square', from: 900, to: 1500, at: 0, length: 0.09, gain: 0.13 }, { wave: 'square', from: 1400, to: 760, at: 0.11, length: 0.16, gain: 0.13 }],
  coo: [{ wave: 'triangle', from: 190, to: 240, at: 0, length: 0.2, gain: 0.45 }],
  dive: [{ wave: 'noise', from: 1600, to: 300, at: 0, length: 0.45, gain: 0.35 }, ...tune('sine', [300, 420, 560, 720], 0.12, 0.09, 0.22).map((note) => ({ ...note, at: note.at + 0.3 }))],
  rustle: [{ wave: 'noise', from: 3200, to: 1900, at: 0, length: 0.22, gain: 0.2 }],
  puff: [{ wave: 'noise', from: 900, to: 300, at: 0, length: 0.22, gain: 0.35 }],
  door: [{ wave: 'sine', from: 240, to: 160, at: 0, length: 0.1, gain: 0.5 }, { wave: 'triangle', from: 660, at: 0.12, length: 0.2, gain: 0.25 }],
  click: [{ wave: 'square', from: 900, to: 600, at: 0, length: 0.05, gain: 0.15 }],
  piano0: tune('triangle', [523, 523, 784, 784, 880, 880, 784], 0.24, 0.5, 0.4),
  piano1: tune('triangle', [523, 587, 659, 523, 523, 587, 659, 523], 0.24, 0.5, 0.4),
  piano2: tune('triangle', [659, 587, 523, 587, 659, 659, 659], 0.24, 0.5, 0.4),
  ding: tune('sine', [1568, 2093], 0.12, 0.5, 0.25),
  plop: [{ wave: 'noise', from: 2400, to: 900, at: 0, length: 0.25, gain: 0.14 }, { wave: 'sine', from: 520, to: 180, at: 0.28, length: 0.12, gain: 0.45 }],
  splash: [{ wave: 'noise', from: 1500, to: 600, at: 0, length: 0.35, gain: 0.4 }, ...tune('sine', [880, 1175], 0.1, 0.18, 0.35)],
  bubble: tune('sine', [420, 560], 0.09, 0.08, 0.2),
  swish: [{ wave: 'noise', from: 900, to: 2600, at: 0, length: 0.18, gain: 0.25 }],
  knock: [{ wave: 'triangle', from: 260, to: 150, at: 0, length: 0.09, gain: 0.6 }],
  log: [{ wave: 'noise', from: 2200, to: 1200, at: 0, length: 0.3, gain: 0.2 }, { wave: 'triangle', from: 220, to: 110, at: 0.25, length: 0.16, gain: 0.7 }],
  tink: [{ wave: 'square', from: 1700, to: 1500, at: 0, length: 0.05, gain: 0.12 }, { wave: 'sine', from: 2300, at: 0.02, length: 0.16, gain: 0.18 }],
  crack: [{ wave: 'noise', from: 1400, to: 400, at: 0, length: 0.3, gain: 0.35 }, ...tune('sine', [1319, 1760], 0.12, 0.2, 0.25)],
  rails: [{ wave: 'noise', from: 500, to: 900, at: 0, length: 0.9, gain: 0.25 }, ...tune('triangle', [150, 150, 150, 150], 0.2, 0.07, 0.4)],
  hammer: [...tune('square', [880, 880, 1175], 0.18, 0.06, 0.14), ...tune('triangle', [784, 1047], 0.13, 0.3, 0.3).map((note) => ({ ...note, at: note.at + 0.55 }))],
  right: tune('triangle', [659, 988], 0.09, 0.2, 0.3),
  oops: [{ wave: 'sine', from: 330, to: 250, at: 0, length: 0.18, gain: 0.3 }],
  card: [{ wave: 'noise', from: 2600, to: 1400, at: 0, length: 0.07, gain: 0.2 }],
  bell0: tune('sine', [523, 1047], 0, 0.55, 0.3),
  bell1: tune('sine', [659, 1319], 0, 0.55, 0.3),
  bell2: tune('sine', [784, 1568], 0, 0.55, 0.3),
  bell3: tune('sine', [1047, 2093], 0, 0.55, 0.3),
  party: tune('triangle', [523, 659, 784, 659, 784, 1047, 784, 1047], 0.14, 0.4, 0.4),
  // A soft whistle going up and a twinkle, never a bang.
  rocket: [{ wave: 'sine', from: 420, to: 1250, at: 0, length: 0.8, gain: 0.16 }, ...tune('sine', [1568, 2093, 1760, 2349, 1976], 0.09, 0.4, 0.13).map((note) => ({ ...note, at: note.at + 0.95 }))],
  gift: tune('triangle', [523, 523, 784, 1047], 0.13, 0.35, 0.4),
  arrival: tune('triangle', [392, 523, 659, 784, 659, 784, 1047, 1319], 0.15, 0.5, 0.4),
} satisfies Record<string, Note[]>;

const VOICES = { chicken: 'cluck', bunny: 'squeak', capybara: 'hum', penguin: 'honk', fox: 'yip', parrot: 'squawk', turtle: 'coo' } as const;

const PIANO = ['piano0', 'piano1', 'piano2'] as const;

export type SoundName = keyof typeof SOUNDS;

export function soundFor(event: GameEvent): SoundName {
  switch (event.type) {
    case 'planted': return 'plant';
    case 'watered': return 'water';
    case 'harvested': return event.golden ? 'golden' : 'harvest';
    case 'sold': return 'coins';
    case 'bought': return 'buy';
    case 'soldBack': return 'back';
    case 'ideaBought': return 'idea';
    case 'ideaPaid': return 'coins';
    case 'moved': return event.key === 'coins' ? 'coins' : event.to === 'friend' ? 'hello' : event.to === 'me' ? 'pick' : 'place';
    case 'chestEmptied': return 'gift';
    case 'sprinklerPlaced': case 'fencePlaced': case 'decoPlaced': return 'place';
    case 'sprinklerPicked': case 'fencePicked': case 'decoTaken': return 'pick';
    case 'decoPainted': return 'open';
    case 'decoBought': return 'buy';
    case 'decoReturned': return 'back';
    case 'satDown': return 'hello';
    case 'cosier': case 'heart': return 'idea';
    case 'gifted': return 'hello';
    case 'wishGranted': return 'coins';
    case 'friendsHelped': return 'gift';
    case 'baking': return 'place';
    case 'bakeReady': return 'ding';
    case 'bakeTaken': return event.golden ? 'golden' : 'harvest';
    case 'animalPainted': return VOICES[event.kind];
    case 'wentIn': case 'wentOut': return 'door';
    case 'switched': return 'click';
    case 'played': return PIANO[event.tune % PIANO.length]!;
    case 'hugged': return 'hum';
    case 'restyled': return event.bought ? 'buy' : 'open';
    case 'farmGrown': return 'idea';
    case 'farmPainted': return 'open';
    case 'giftPiece': return 'gift';
    case 'travelled': return event.to === 'reef' ? 'dive' : 'door';
    case 'opened': return 'pick';
    case 'shaken': return event.fruit ? 'log' : 'rustle';
    case 'cast': return 'plop';
    case 'fishBites': return 'splash';
    case 'fishAway': return 'bubble';
    case 'found': return event.golden ? 'golden' : event.first ? 'gift' : 'harvest';
    case 'netMissed': return 'swish';
    case 'knocked': return event.log ? 'log' : 'knock';
    case 'foraged': return 'harvest';
    case 'mined': return event.stone ? 'crack' : 'tink';
    case 'rode': return 'rails';
    case 'sledging': return 'swish';
    case 'gotStar': return 'ding';
    case 'bumped': case 'snowballStuck': return 'puff';
    case 'slid': return 'coins';
    case 'snowmanMade': return 'gift';
    case 'bathed': return 'bubble';
    case 'wildWish': case 'wildPetted': case 'wildFed': case 'animalJoined': return VOICES[event.kind];
    case 'villageFull': return 'oops';
    case 'crafted': return 'hammer';
    case 'cartCame': return event.crops > 0 ? 'harvest' : 'oops';
    case 'donated': return 'idea';
    case 'admired': return 'hello';
    case 'donations': return 'coins';
    case 'ate': return 'hum';
    case 'flowerBought': return 'buy';
    case 'flowerReturned': return 'back';
    case 'flowerPlanted': return 'plant';
    case 'flowersWatered': return 'water';
    case 'flowerPicked': return 'harvest';
    case 'flowerTaken': return 'pick';
    case 'flowersMixed': case 'bouquetTied': return 'golden';
    case 'lessonDone': return 'gift';
    case 'petted': case 'fed': case 'animalBought': case 'animalComes': case 'animalStays': return VOICES[event.kind];
    case 'animalReturned': return 'back';
    case 'collected': return event.golden ? 'golden' : 'harvest';
    case 'openMenu': return 'open';
    case 'greeted': case 'waved': return 'hello';
    case 'hopped': return 'hop';
    case 'wentToBed': return 'sleep';
    case 'morning': return 'morning';
    case 'rain': return 'rain';
    case 'newSeason': return 'season';
    case 'partyTomorrow': return 'season';
    case 'party': return 'party';
    case 'eggFound': return 'harvest';
    case 'allEggs': return 'golden';
    case 'eggsLeft': case 'rocketsWait': return 'hello';
    case 'rocket': return 'rocket';
    case 'soupAdded': return 'plop';
    case 'soupEaten': return 'hum';
    case 'hung': return 'ding';
    case 'parcelOpened': return 'gift';
    case 'gift': return 'gift';
    case 'villagerArrived': return 'arrival';
  }
}
