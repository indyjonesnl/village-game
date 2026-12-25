import type { Avatar, GiftHat } from '../sim/types';

export const SKINS = ['#fde0c8', '#f6cba6', '#e8b088', '#d29566', '#b07445', '#8a5532', '#66391f', '#4a2816'];
/** Shared by hair, clothes and shoes. */
export const COLORS = [
  '#e4572e', '#f3a712', '#ffd93d', '#7bc950', '#2a9d8f', '#4cc9f0',
  '#3a6ea5', '#7b5ea7', '#ff8fab', '#6b4226', '#2f2f3a', '#f7f4ea',
];
export const FACES = 6;
/** Short, bob, ponytail, bunches, curls, spikes. */
export const HAIRS = 6;
/** T-shirt, stripes, hoodie, star, tunic, jacket. */
export const TOPS = 6;
/** Trousers, shorts, skirt, dungarees. */
export const BOTTOMS = 4;
/** Trainers, boots, sandals. */
export const SHOES = 3;
/** Cap, straw hat, woolly hat, flower crown, bunny ears, wizard hat. */
export const HATS = 6;
/** Glasses, backpack, cape, scarf. */
export const EXTRAS = 4;

/** Each character has their own picture and colour, shown on what is theirs. */
export const EMBLEMS = ['star', 'heart', 'cat', 'rocket', 'flower', 'fish', 'moon', 'crown', 'butterfly', 'car', 'dino', 'lightning'] as const;
export const OWN_COLORS = ['#e4483c', '#2f7fe0', '#f5b81c', '#3da84a', '#9a5bd0', '#f277a8', '#19b5b0', '#8a5a34'];

export const allowedHats = (gifts: GiftHat[]): Avatar['hat'][] => [null, ...Array.from({ length: HATS }, (_, i) => i), ...gifts];

export function randomAvatar(random: () => number, id: string): Avatar {
  const pick = (count: number) => Math.floor(random() * count);
  return {
    id,
    name: '',
    skin: pick(SKINS.length),
    face: pick(FACES),
    hair: pick(HAIRS),
    hairColor: pick(COLORS.length),
    top: pick(TOPS),
    topColor: pick(COLORS.length),
    bottom: pick(BOTTOMS),
    bottomColor: pick(COLORS.length),
    shoes: pick(SHOES),
    shoesColor: pick(COLORS.length),
    hat: random() < 0.5 ? null : pick(HATS),
    extra: random() < 0.6 ? null : pick(EXTRAS),
    emblem: pick(EMBLEMS.length),
    color: pick(OWN_COLORS.length),
  };
}

const look = (id: string, values: Partial<Avatar>): Avatar => ({
  id, name: '', skin: 1, face: 0, hair: 0, hairColor: 9, top: 0, topColor: 5, bottom: 0, bottomColor: 6,
  shoes: 0, shoesColor: 11, hat: null, extra: null, emblem: 0, color: 0, ...values,
});

export const VILLAGER_LOOKS: Record<string, Avatar> = {
  shopkeeper: look('shopkeeper', { skin: 4, face: 1, hair: 1, hairColor: 10, top: 1, topColor: 0, bottom: 3, bottomColor: 4, extra: 0 }),
  gardener: look('gardener', { skin: 2, face: 5, hair: 0, hairColor: 11, top: 5, topColor: 3, bottom: 0, bottomColor: 9, shoes: 1, shoesColor: 1, hat: 1 }),
  child: look('child', { skin: 0, face: 4, hair: 3, hairColor: 0, top: 3, topColor: 2, bottom: 1, bottomColor: 6, shoesColor: 0 }),
  newcomer: look('newcomer', { skin: 6, face: 3, hair: 4, hairColor: 10, top: 4, topColor: 7, bottom: 0, bottomColor: 10, shoes: 1, shoesColor: 9, extra: 3 }),
  baker: look('baker', { skin: 3, face: 2, hair: 0, hairColor: 9, top: 5, topColor: 11, bottom: 0, bottomColor: 0, shoesColor: 9, hat: 'chefHat' }),
  curator: look('curator', { skin: 5, face: 1, hair: 5, hairColor: 11, top: 5, topColor: 6, bottom: 2, bottomColor: 4, shoesColor: 9, extra: 0 }),
  florist: look('florist', { skin: 7, face: 4, hair: 2, hairColor: 10, top: 4, topColor: 8, bottom: 2, bottomColor: 3, shoes: 1, shoesColor: 3, hat: 3 }),
  teacher: look('teacher', { skin: 1, face: 0, hair: 1, hairColor: 1, top: 2, topColor: 4, bottom: 0, bottomColor: 10, shoesColor: 9, extra: 0 }),
  smith: look('smith', { skin: 3, face: 2, hair: 5, hairColor: 0, top: 0, topColor: 11, bottom: 3, bottomColor: 9, shoes: 1, shoesColor: 10 }),
};
