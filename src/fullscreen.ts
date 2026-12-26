/** Not in every browser: some keys only reach a page that asked for them while it fills the screen. */
interface KeyLock {
  lock(codes: string[]): Promise<void>;
}

/** What menus need to know about the full screen. */
export interface FullScreenSwitch {
  readonly possible: boolean;
  readonly state: 'off' | 'on' | 'waiting';
  toggle(): unknown;
}

/** Lets the village fill the whole screen, without the address bar. */
export class FullScreen implements FullScreenSwitch {
  private waiting = false;

  constructor(private readonly page: Document) {}

  get possible(): boolean {
    return this.page.fullscreenEnabled === true;
  }

  get state(): 'off' | 'on' | 'waiting' {
    if (this.page.fullscreenElement) return 'on';
    return this.waiting ? 'waiting' : 'off';
  }

  async toggle(): Promise<void> {
    if (this.waiting) this.stopWaiting();
    else if (this.state === 'on') await this.page.exitFullscreen();
    else await this.enter();
  }

  private async enter(): Promise<void> {
    try {
      await this.page.documentElement.requestFullscreen({ navigationUI: 'hide' });
    } catch {
      // Some browsers do not count a controller: the next touch, click or key does it.
      this.waiting = true;
      for (const type of ['pointerup', 'keydown']) window.addEventListener(type, this.retry, true);
      return;
    }
    // Esc then pauses the game; holding it still leaves the full screen.
    const { keyboard } = navigator as Navigator & { keyboard?: KeyLock };
    await keyboard?.lock?.(['Escape', 'BrowserBack']).catch(() => {});
  }

  private readonly retry = (): void => {
    this.stopWaiting();
    void this.enter();
  };

  private stopWaiting(): void {
    this.waiting = false;
    for (const type of ['pointerup', 'keydown']) window.removeEventListener(type, this.retry, true);
  }
}
