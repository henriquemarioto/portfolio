/** Characters from empty to dense. A luminance of 0..1 picks one. */
export const RAMP = ' .\u00b7:-=+*oxX#%@';
const LAST = RAMP.length - 1;

/** Four shades, faint to strong, for each material. */
export type Shades = readonly [string, string, string, string];
export type Palette = readonly [body: Shades, accent: Shades];

export const PALETTES = {
  dark: [
    ['#3d3d3d', '#777777', '#b4b4b4', '#ffffff'],
    ['#0b3a66', '#0a5cad', '#0384fc', '#8ecbff']
  ],
  light: [
    ['#b5b5b5', '#7d7d7d', '#3d3d3d', '#000000'],
    ['#b8dcff', '#6cb7ff', '#0384fc', '#0261bd']
  ],
  accent: [
    ['#0272dc', '#025cb3', '#013a70', '#000000'],
    ['#0272dc', '#025cb3', '#013a70', '#000000']
  ]
} as const satisfies Record<string, Palette>;

export type PaletteName = keyof typeof PALETTES;

export interface SceneContext {
  canvas: HTMLCanvasElement;
  /** Resolved monospace font-family. */
  font: string;
  reducedMotion: () => boolean;
}

export interface Scene {
  /** Time, in seconds, of the frame shown when motion is reduced. */
  still: number;
  /** False for scenes that draw once per resize. */
  animated: boolean;
  /** True for scenes that depend on the scroll position, redrawn on scroll even with reduced motion. */
  followsScroll?: boolean;
  /** Fits the backing store to the element. Returns false while it has no size. */
  resize(): boolean;
  frame(time: number): void;
  dispose?(): void;
}

export type SceneFactory<Options> = (context: SceneContext, options: Options) => Scene;

export const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export const smoothstep = (value: number) => {
  const v = clamp(value, 0, 1);
  return v * v * (3 - 2 * v);
};

/** Stable pseudo-random number in 0..1 for a pair of coordinates. */
export const hash = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export const glyph = (luminance: number) => RAMP[Math.round(clamp(luminance, 0, 1) * LAST)];
export const shade = (luminance: number) => clamp(Math.floor(luminance * 4), 0, 3);

export function get2d(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('2D canvas is not available');
  return context;
}

/** Sizes the canvas for the screen density. Returns null while the element has no size. */
export function fitCanvas(canvas: HTMLCanvasElement, context: CanvasRenderingContext2D) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return null;
  const density = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);
  context.setTransform(density, 0, 0, density, 0, 0);
  return { width, height, density };
}

/** A canvas divided into character cells, painted from luminance and material buffers. */
export class CharGrid {
  readonly context: CanvasRenderingContext2D;
  width = 0;
  height = 0;
  fontSize = 0;
  cellWidth = 0;
  cellHeight = 0;
  cols = 0;
  rows = 0;
  luminance = new Float32Array(0);
  material = new Uint8Array(0);
  depth = new Float32Array(0);

  constructor(
    private readonly scene: SceneContext,
    private readonly fontSizeFor: (width: number) => number,
    private readonly lineHeight = 1.16
  ) {
    this.context = get2d(scene.canvas);
  }

  resize() {
    const size = fitCanvas(this.scene.canvas, this.context);
    if (!size) return false;
    this.width = size.width;
    this.height = size.height;
    this.fontSize = this.fontSizeFor(size.width);
    this.context.font = `500 ${this.fontSize}px ${this.scene.font}`;
    this.context.textBaseline = 'top';
    // Any letter spacing turns ligatures off, which would otherwise merge runs such as "==".
    if ('letterSpacing' in this.context) this.context.letterSpacing = '0.001px';
    this.cellWidth = this.context.measureText('M'.repeat(100)).width / 100;
    this.cellHeight = this.fontSize * this.lineHeight;
    this.cols = Math.ceil(this.width / this.cellWidth);
    this.rows = Math.ceil(this.height / this.cellHeight);
    const cells = this.cols * this.rows;
    this.luminance = new Float32Array(cells);
    this.material = new Uint8Array(cells);
    this.depth = new Float32Array(cells);
    return true;
  }

  clear() {
    this.luminance.fill(0);
    this.material.fill(0);
    this.depth.fill(-Infinity);
  }

  /** Draws the luminance and material buffers. */
  paint(palette: Palette) {
    const { luminance, material } = this;
    this.paintCells(
      [...palette[0], ...palette[1]],
      cell => (luminance[cell] <= 0.03 ? -1 : material[cell] * 4 + shade(luminance[cell])),
      cell => glyph(luminance[cell])
    );
  }

  /**
   * Draws one string per row and colour, which is far cheaper than one call per cell.
   * A colour index below zero leaves the cell empty.
   */
  paintCells(colors: readonly string[], colorOf: (cell: number) => number, charOf: (cell: number) => string) {
    const { context, cols, rows } = this;
    context.clearRect(0, 0, this.width, this.height);
    for (let row = 0; row < rows; row++) {
      const runs: (string[] | undefined)[] = new Array(colors.length);
      for (let col = 0; col < cols; col++) {
        const cell = row * cols + col;
        const key = colorOf(cell);
        if (key < 0) continue;
        const char = charOf(cell);
        if (char === ' ') continue;
        const run = runs[key] ?? [];
        runs[key] = run;
        while (run.length < col) run.push(' ');
        run.push(char);
      }
      for (let key = 0; key < colors.length; key++) {
        const run = runs[key];
        if (!run) continue;
        context.fillStyle = colors[key];
        context.fillText(run.join(''), 0, row * this.cellHeight);
      }
    }
  }
}

/** Follows the pointer over an element, easing towards it. Coordinates are 0..1. */
export class PointerTracker {
  x = 0.5;
  y = 0.4;
  /** 0 when the pointer is away, 1 when it is over the element. */
  presence = 0;
  private target = { x: 0.5, y: 0.4, presence: 0 };

  constructor(private readonly element: HTMLElement) {
    element.addEventListener('pointermove', this.move);
    element.addEventListener('pointerleave', this.leave);
  }

  private move = (event: PointerEvent) => {
    const box = this.element.getBoundingClientRect();
    this.target = {
      x: (event.clientX - box.left) / box.width,
      y: (event.clientY - box.top) / box.height,
      presence: 1
    };
  };

  private leave = () => {
    this.target = { x: 0.5, y: 0.4, presence: 0 };
  };

  step() {
    this.x += (this.target.x - this.x) * 0.09;
    this.y += (this.target.y - this.y) * 0.09;
    this.presence += (this.target.presence - this.presence) * 0.08;
  }

  dispose() {
    this.element.removeEventListener('pointermove', this.move);
    this.element.removeEventListener('pointerleave', this.leave);
  }
}

/** A picture stored as characters: a-p is luminance 0..15, A-P the same in the accent colour. */
export interface PictureData {
  w: number;
  h: number;
  px: string;
}

export function readPixel(data: PictureData, index: number) {
  const code = data.px.charCodeAt(index);
  const accent = code < 97;
  return { luminance: (code - (accent ? 65 : 97)) / 15, accent };
}
