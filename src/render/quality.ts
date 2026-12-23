export type Quality = 0 | 1 | 2;

export const QUALITY: Record<Quality, { pixelRatio: number; shadows: number }> = {
  2: { pixelRatio: 2, shadows: 2048 },
  1: { pixelRatio: 1, shadows: 1024 },
  0: { pixelRatio: 0.75, shadows: 0 },
};

const SLOW_MS = 22;
const FAST_MS = 12;
const SLOW_WINDOW = 2000;
const FAST_WINDOW = 20_000;
/** Longer gaps are a hidden tab or a sleeping laptop, not a slow computer. */
const HICCUP_MS = 500;

/** Lowers the picture when frames get slow, and tries the better one again only once. */
export class QualityControl {
  level: Quality = 2;
  private spent = 0;
  private frames = 0;
  private fastFor = 0;
  private mayClimb = true;

  /** Returns true when the level changed. */
  record(frameMs: number): boolean {
    if (frameMs > HICCUP_MS) return false;
    this.spent += frameMs;
    this.frames++;
    if (this.spent < SLOW_WINDOW) return false;
    const average = this.spent / this.frames;
    const window = this.spent;
    this.spent = 0;
    this.frames = 0;
    if (average > SLOW_MS && this.level > 0) {
      this.level--;
      this.fastFor = 0;
      return true;
    }
    this.fastFor = average < FAST_MS ? this.fastFor + window : 0;
    if (this.fastFor < FAST_WINDOW || this.level === 2 || !this.mayClimb) return false;
    this.level++;
    this.fastFor = 0;
    this.mayClimb = false;
    return true;
  }
}

/** The name of the graphics card the browser really uses. */
export function graphicsCard(gl: WebGLRenderingContext | WebGL2RenderingContext): string {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
}
