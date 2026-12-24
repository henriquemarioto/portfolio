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
  /** Draws the scene. `delta` is how long the last frame lasted, in seconds, or 0 for a still one. */
  frame(time: number, delta: number): void;
  dispose?(): void;
}

export type SceneFactory<Options> = (context: SceneContext, options: Options) => Scene;

export const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export const smoothstep = (value: number) => {
  const v = clamp(value, 0, 1);
  return v * v * (3 - 2 * v);
};

/** Share of the way to a target covered in `delta` seconds, when `rate` is covered every 50 ms. */
export const ease = (rate: number, delta: number) => 1 - (1 - rate) ** (delta * 20);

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
export function fitCanvas(canvas: HTMLCanvasElement, context?: CanvasRenderingContext2D) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return null;
  const density = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);
  context?.setTransform(density, 0, 0, density, 0, 0);
  return { width, height, density };
}

/** Room for every character in every colour: 14 characters by 8 colours at most. */
const SHEET_COLS = 16;
const SHEET_ROWS = 8;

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

  private density = 1;
  /** What each cell shows now: 0 when empty, otherwise the character code and its colour. */
  private shown = new Uint16Array(0);
  /** Ready-made pictures of the characters, drawn the first time each one is needed. */
  private readonly sprites = document.createElement('canvas');
  private readonly slots = new Map<number, number>();

  constructor(
    private readonly scene: SceneContext,
    private readonly fontSizeFor: (width: number) => number,
    private readonly lineHeight = 1.16
  ) {
    this.context = get2d(scene.canvas);
  }

  /** Cells take whole device pixels, so each one can be cleared and drawn without touching others. */
  resize() {
    const size = fitCanvas(this.scene.canvas, this.context);
    if (!size) return false;
    const { width, height, density } = size;
    this.width = width;
    this.height = height;
    this.density = density;
    this.setFont(this.context, 100);
    const advance = this.context.measureText('M'.repeat(10)).width / 1000;
    this.cellWidth = Math.floor(this.fontSizeFor(width) * advance * density + 0.3) / density;
    this.fontSize = this.cellWidth / advance;
    this.cellHeight = Math.round(this.fontSize * this.lineHeight * density) / density;
    this.setFont(this.context, this.fontSize);
    // Any letter spacing turns ligatures off, which would otherwise merge runs such as "==".
    if ('letterSpacing' in this.context) this.context.letterSpacing = '0.001px';
    this.cols = Math.ceil(width / this.cellWidth);
    this.rows = Math.ceil(height / this.cellHeight);
    const cells = this.cols * this.rows;
    this.luminance = new Float32Array(cells);
    this.material = new Uint8Array(cells);
    this.depth = new Float32Array(cells);
    this.shown = new Uint16Array(cells);
    this.slots.clear();
    this.sprites.width = Math.round(this.cellWidth * density) * SHEET_COLS;
    this.sprites.height = Math.round(this.cellHeight * density) * SHEET_ROWS;
    return true;
  }

  private setFont(context: CanvasRenderingContext2D, size: number) {
    context.font = `500 ${size}px ${this.scene.font}`;
    context.textBaseline = 'top';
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
   * Draws only the cells that changed since the last call, which is what makes 60 frames a second cheap.
   * A colour index below zero leaves the cell empty.
   */
  paintCells(colors: readonly string[], colorOf: (cell: number) => number, charOf: (cell: number) => string) {
    const { context, cols, shown, cellWidth, cellHeight } = this;
    const spriteWidth = cellWidth * this.density;
    const spriteHeight = cellHeight * this.density;
    for (let cell = 0; cell < shown.length; cell++) {
      const color = colorOf(cell);
      const char = color < 0 ? ' ' : charOf(cell);
      const code = char === ' ' ? 0 : (color << 8) | char.charCodeAt(0);
      if (code === shown[cell]) continue;
      const x = (cell % cols) * cellWidth;
      const y = Math.floor(cell / cols) * cellHeight;
      if (shown[cell]) context.clearRect(x, y, cellWidth, cellHeight);
      shown[cell] = code;
      if (!code) continue;
      const slot = this.slots.get(code) ?? this.addSprite(code, char, colors[color]);
      context.drawImage(
        this.sprites,
        (slot % SHEET_COLS) * spriteWidth,
        Math.floor(slot / SHEET_COLS) * spriteHeight,
        spriteWidth,
        spriteHeight,
        x,
        y,
        cellWidth,
        cellHeight
      );
    }
  }

  private addSprite(code: number, char: string, color: string) {
    const slot = this.slots.size;
    this.slots.set(code, slot);
    const sheet = get2d(this.sprites);
    const { cellWidth, cellHeight } = this;
    const x = (slot % SHEET_COLS) * cellWidth;
    const y = Math.floor(slot / SHEET_COLS) * cellHeight;
    sheet.setTransform(this.density, 0, 0, this.density, 0, 0);
    this.setFont(sheet, this.fontSize);
    sheet.fillStyle = color;
    sheet.save();
    sheet.beginPath();
    sheet.rect(x, y, cellWidth, cellHeight);
    sheet.clip();
    sheet.fillText(char, x, y);
    sheet.restore();
    return slot;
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

  step(delta: number) {
    this.x += (this.target.x - this.x) * ease(0.09, delta);
    this.y += (this.target.y - this.y) * ease(0.09, delta);
    this.presence += (this.target.presence - this.presence) * ease(0.08, delta);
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
