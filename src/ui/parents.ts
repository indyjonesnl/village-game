import { TEXT } from '../data/en';
import { exportVillage, importVillage, SaveError } from '../save/format';
import { SAVE_SLOTS, type SaveSlot, type SaveStore } from '../save/store';
import { el, picture } from './dom';
import { icon } from './icons';
import { MenuGrid, type MenuInput, type MenuItem, type Screen } from './menu';

interface Options {
  store: SaveStore | null;
  graphicsCard: string;
  onTyping: (on: boolean) => void;
  onClose: () => void;
}

/** Copies, deleting and names. For grown-ups, so words are fine here. */
export class ParentsScreen implements Screen {
  readonly el: HTMLElement;
  private readonly grid = new MenuGrid([], 3);
  private readonly names = el('div', 'names');
  private readonly message = el('div', 'message');
  private sure: SaveSlot | null = null;
  private closed = false;

  constructor(private readonly options: Options) {
    const facts = `${TEXT.graphicsCard}: ${options.graphicsCard} · ${TEXT.version}: ${__APP_VERSION__}`;
    this.el = el('div', 'panel parents', this.grid.el, this.names, this.message, el('div', 'facts', facts));
    this.grid.onClick = (id) => void this.choose(id);
    this.grid.setItems([this.closeItem()]);
    void this.load();
  }

  private closeItem = (): MenuItem => ({ id: 'close', icon: 'back', label: TEXT.close, enabled: true, at: { x: 1, y: 2 } });

  private async load(): Promise<void> {
    const { store } = this.options;
    if (!store) {
      this.message.textContent = TEXT.notSaving;
      return;
    }
    const infos = await store.list();
    const items: MenuItem[] = [];
    const rows: HTMLElement[] = [];
    for (const slot of SAVE_SLOTS) {
      const info = infos.find((i) => i.slot === slot);
      const image = info?.picture ? Object.assign(el('img', 'photo'), { src: info.picture, alt: '' }) : null;
      if (info?.state !== 'damaged')
        items.push({
          id: `${info ? 'download' : 'upload'}${slot}`,
          icon: image ?? picture(icon(info ? 'save' : 'load')),
          label: info ? TEXT.download : TEXT.upload,
          enabled: true,
          at: { x: slot, y: 0 },
        });
      if (info) {
        const sure = this.sure === slot;
        items.push({ id: `remove${slot}`, icon: sure ? 'sad' : 'bin', label: sure ? TEXT.removeSure : TEXT.remove, enabled: true, at: { x: slot, y: 1 } });
      }
      const loaded = info?.state === 'ok' ? await store.load(slot) : null;
      const { avatars = [], animals = [] } = loaded?.file.world ?? {};
      rows.push(el('div', '', ...[...avatars, ...animals].map(({ id, name }) => this.nameField(slot, id, name))));
    }
    if (this.closed) return;
    this.grid.setItems([...items, this.closeItem()]);
    const anyone = rows.some((row) => row.childElementCount > 0);
    this.names.replaceChildren(...rows);
    if (anyone) this.names.append(el('small', '', TEXT.names));
  }

  private nameField(slot: SaveSlot, id: string | number, name: string): HTMLInputElement {
    const field = Object.assign(el('input'), { value: name, maxLength: 20, placeholder: typeof id === 'number' ? TEXT.animal : TEXT.character });
    field.addEventListener('focus', () => this.options.onTyping(true));
    field.addEventListener('blur', () => {
      this.options.onTyping(false);
      void this.rename(slot, id, field.value.trim());
    });
    field.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === 'Escape') field.blur();
    });
    return field;
  }

  private async rename(slot: SaveSlot, id: string | number, name: string): Promise<void> {
    const loaded = await this.options.store!.load(slot);
    const { avatars = [], animals = [] } = loaded?.file.world ?? {};
    const named = [...avatars, ...animals].find((one) => one.id === id);
    // An animal always has a name.
    if (!loaded || !named || named.name === name || (typeof id === 'number' && !name)) return;
    named.name = name;
    await this.options.store!.save(slot, loaded.file);
  }

  private async choose(id: string): Promise<void> {
    const slot = Number(id.at(-1)) as SaveSlot;
    const { store } = this.options;
    if (id !== `remove${slot}`) this.sure = null;
    this.message.textContent = '';
    if (id === 'close') return this.close();
    if (!store) return;
    if (id.startsWith('download')) await this.download(store, slot);
    else if (id.startsWith('upload')) this.upload(store, slot);
    else if (this.sure === slot) {
      await store.remove(slot);
      this.sure = null;
    } else this.sure = slot;
    await this.load();
  }

  private async download(store: SaveStore, slot: SaveSlot): Promise<void> {
    const loaded = await store.load(slot);
    if (!loaded) return;
    const url = URL.createObjectURL(new Blob([exportVillage(loaded.file)], { type: 'application/json' }));
    const day = new Date(loaded.file.savedAt).toISOString().slice(0, 10);
    Object.assign(el('a'), { href: url, download: `village-${slot + 1}-${day}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  private upload(store: SaveStore, slot: SaveSlot): void {
    const field = Object.assign(el('input'), { type: 'file', accept: '.json,application/json' });
    field.addEventListener('change', async () => {
      const chosen = field.files?.[0];
      if (!chosen) return;
      try {
        await store.save(slot, importVillage(await chosen.text()));
      } catch (error) {
        this.message.textContent = error instanceof SaveError ? TEXT.uploadFailed : TEXT.notSaving;
      }
      await this.load();
    });
    field.click();
  }

  private close(): void {
    this.closed = true;
    this.options.onTyping(false);
    this.options.onClose();
  }

  refresh(): void {}

  handle(input: MenuInput): 'stay' | 'close' {
    if (input.pressed.has('hop')) {
      this.close();
      return 'close';
    }
    this.grid.move(input.dx, input.dz);
    if (input.pressed.has('do') && this.grid.current) void this.choose(this.grid.current.id);
    return 'stay';
  }
}
