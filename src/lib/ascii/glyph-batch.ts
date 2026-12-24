import { get2d } from './core';

/** Draws thousands of small pictures from one sheet of square tiles, at any position. */
export interface GlyphBatch {
  /** Takes a new sheet. Call it again whenever the sheet or the canvas size changes. */
  load(sheet: HTMLCanvasElement, tile: number): void;
  clear(): void;
  /** Adds a tile centred on a point. All values are in device pixels or whole tiles. */
  add(x: number, y: number, column: number, row: number): void;
  flush(): void;
  dispose(): void;
}

const VERTEX = `
attribute vec4 glyph;
uniform vec2 canvas;
uniform float tile;
varying vec2 corner;
void main() {
  gl_Position = vec4(glyph.xy / canvas * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
  gl_PointSize = tile;
  corner = glyph.zw;
}`;

const FRAGMENT = `
precision mediump float;
uniform sampler2D sheet;
uniform vec2 tiles;
varying vec2 corner;
void main() {
  gl_FragColor = texture2D(sheet, (corner + gl_PointCoord) / tiles);
}`;

function createProgram(gl: WebGLRenderingContext) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT]
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

/** Sends every glyph to the graphics card in a single call. */
function createGpuBatch(canvas: HTMLCanvasElement, gl: WebGLRenderingContext, capacity: number): GlyphBatch {
  const glyphs = new Float32Array(capacity * 4);
  let count = 0;
  let program: WebGLProgram | null = null;
  let current: { sheet: HTMLCanvasElement; tile: number } | undefined;

  function setUp() {
    program = createProgram(gl);
    if (!program || !current) return;
    const { sheet, tile } = current;
    // biome-ignore lint/correctness/useHookAtTopLevel: a WebGL call, not a React hook
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, glyphs.byteLength, gl.DYNAMIC_DRAW);
    const attribute = gl.getAttribLocation(program, 'glyph');
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute, 4, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(gl.getUniformLocation(program, 'canvas'), canvas.width, canvas.height);
    gl.uniform1f(gl.getUniformLocation(program, 'tile'), tile);
    gl.uniform2f(gl.getUniformLocation(program, 'tiles'), sheet.width / tile, sheet.height / tile);
  }

  // The system may take the graphics card away, for example after sleep.
  const onLost = (event: Event) => event.preventDefault();
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', setUp);

  return {
    load(sheet, tile) {
      current = { sheet, tile };
      setUp();
    },
    clear() {
      count = 0;
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
    add(x, y, column, row) {
      const i = count++ * 4;
      glyphs[i] = x;
      glyphs[i + 1] = y;
      glyphs[i + 2] = column;
      glyphs[i + 3] = row;
    },
    flush() {
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, glyphs.subarray(0, count * 4));
      gl.drawArrays(gl.POINTS, 0, count);
    },
    dispose() {
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', setUp);
    }
  };
}

/** For browsers without WebGL. */
function createCanvasBatch(canvas: HTMLCanvasElement): GlyphBatch {
  const context = get2d(canvas);
  let sheet: HTMLCanvasElement | undefined;
  let tile = 0;
  return {
    load(nextSheet, nextTile) {
      sheet = nextSheet;
      tile = nextTile;
      context.setTransform(1, 0, 0, 1, 0, 0);
    },
    clear: () => context.clearRect(0, 0, canvas.width, canvas.height),
    add(x, y, column, row) {
      if (!sheet) return;
      const half = tile / 2;
      context.drawImage(sheet, column * tile, row * tile, tile, tile, x - half, y - half, tile, tile);
    },
    flush() {},
    dispose() {}
  };
}

export function createGlyphBatch(canvas: HTMLCanvasElement, capacity: number): GlyphBatch {
  const gl = canvas.getContext('webgl', { antialias: false, depth: false, powerPreference: 'low-power' });
  return gl ? createGpuBatch(canvas, gl, capacity) : createCanvasBatch(canvas);
}
