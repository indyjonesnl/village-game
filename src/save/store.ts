import { type IDBPDatabase, openDB } from 'idb';
import { readSave, SaveError, type SaveFile } from './format';

export type SaveSlot = 0 | 1 | 2;
export const SAVE_SLOTS: SaveSlot[] = [0, 1, 2];

export interface SlotInfo {
  slot: SaveSlot;
  picture: string;
  savedAt: number;
  state: 'ok' | 'damaged';
}

type ReadResult = { file: SaveFile } | { problem: 'none' | SaveError['reason'] };

function read(raw: unknown): ReadResult {
  if (raw === undefined) return { problem: 'none' };
  try {
    return { file: readSave(raw) };
  } catch (error) {
    if (error instanceof SaveError) return { problem: error.reason };
    throw error;
  }
}

const TABLE = 'slots';

/** Three villages in IndexedDB, each with the copy before it. Unreadable data is never thrown away. */
export class SaveStore {
  private constructor(private readonly db: IDBPDatabase) {}

  static async open(): Promise<SaveStore> {
    const db = await openDB('village-game', 1, { upgrade: (database) => void database.createObjectStore(TABLE) });
    return new SaveStore(db);
  }

  async save(slot: SaveSlot, file: SaveFile): Promise<void> {
    const tx = this.db.transaction(TABLE, 'readwrite');
    const raw = await tx.store.get(`${slot}:current`);
    const current = read(raw);
    if ('problem' in current && current.problem === 'newer') {
      await tx.done;
      throw new SaveError('newer');
    }
    if ('file' in current) await tx.store.put(raw, `${slot}:previous`);
    else if (current.problem !== 'none') await tx.store.put(raw, `${slot}:damaged`);
    await tx.store.put(file, `${slot}:current`);
    await tx.done;
  }

  /** Null means an empty place. A village that is there but cannot be opened throws a SaveError. */
  async load(slot: SaveSlot): Promise<{ file: SaveFile; from: 'current' | 'previous' } | null> {
    const current = read(await this.db.get(TABLE, `${slot}:current`));
    if ('file' in current) return { file: current.file, from: 'current' };
    if (current.problem === 'none') return null;
    if (current.problem === 'newer') throw new SaveError('newer');
    const previous = read(await this.db.get(TABLE, `${slot}:previous`));
    if ('file' in previous) return { file: previous.file, from: 'previous' };
    throw new SaveError(current.problem);
  }

  async list(): Promise<SlotInfo[]> {
    const infos: SlotInfo[] = [];
    for (const slot of SAVE_SLOTS) {
      if ((await this.db.get(TABLE, `${slot}:current`)) === undefined) continue;
      const loaded = await this.load(slot).catch((error: unknown) => {
        if (error instanceof SaveError) return null;
        throw error;
      });
      infos.push(
        loaded
          ? { slot, picture: loaded.file.picture, savedAt: loaded.file.savedAt, state: 'ok' }
          : { slot, picture: '', savedAt: 0, state: 'damaged' },
      );
    }
    return infos;
  }

  async remove(slot: SaveSlot): Promise<void> {
    const tx = this.db.transaction(TABLE, 'readwrite');
    for (const part of ['current', 'previous', 'damaged']) await tx.store.delete(`${slot}:${part}`);
    await tx.done;
  }
}
