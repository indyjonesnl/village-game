import type { Avatar } from './types';

/** A plain character for tests. */
export const testAvatar = (id: string): Avatar => ({
  id, name: '', skin: 0, face: 0, hair: 0, hairColor: 0, top: 0, topColor: 0,
  bottom: 0, bottomColor: 0, shoes: 0, shoesColor: 0, hat: null, extra: null,
});
