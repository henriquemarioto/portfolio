// Turns the portrait photo into the character data used by src/lib/ascii. Run with: npm run ascii
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const root = new URL('..', import.meta.url);
const file = path => new URL(path, root).pathname;
const clamp = value => Math.min(1, Math.max(0, value));
const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length;

/** One cell: luminance 0..1, and whether it takes the accent colour. */
function encodeCell({ luminance, accent }) {
  return String.fromCharCode((accent ? 65 : 97) + Math.round(clamp(luminance) * 15));
}

/** Splits the picture into cells. Cells that are mostly transparent come back as null. */
async function readCells(source, cols, rows) {
  const { data, info } = await sharp(file(source)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const cells = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const lights = [];
      const colors = [0, 0, 0];
      let total = 0;
      const right = Math.floor(((col + 1) * info.width) / cols);
      const bottom = Math.floor(((row + 1) * info.height) / rows);
      for (let y = Math.floor((row * info.height) / rows); y < bottom; y++) {
        for (let x = Math.floor((col * info.width) / cols); x < right; x++) {
          total++;
          const i = (y * info.width + x) * 4;
          if (data[i + 3] < 128) continue;
          lights.push((0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2]) / 255);
          for (let c = 0; c < 3; c++) colors[c] += data[i + c];
        }
      }
      if (lights.length * 2 < total) {
        cells.push(null);
        continue;
      }
      lights.sort((a, b) => a - b);
      const darkest = mean(lights.slice(0, Math.ceil(lights.length * 0.35)));
      const strongest = Math.max(...colors);
      cells.push({
        light: 0.85 * mean(lights) + 0.15 * darkest,
        saturation: strongest ? (strongest - Math.min(...colors)) / strongest : 0
      });
    }
  }
  return cells;
}

/** How dense the characters are for each luminance of the photo: skin stays quiet, hair does not clog. */
const TONES = [
  [0, 1],
  [0.08, 0.92],
  [0.16, 0.76],
  [0.28, 0.58],
  [0.42, 0.36],
  [0.55, 0.2],
  [0.68, 0.11],
  [1, 0.07]
];

function inkFor(light) {
  const next = TONES.findIndex(([value]) => value >= light);
  if (next < 1) return TONES[0][1];
  const [fromLight, fromInk] = TONES[next - 1];
  const [toLight, toInk] = TONES[next];
  return fromInk + ((light - fromLight) / (toLight - fromLight)) * (toInk - fromInk);
}

/** The glasses in portrait.png, as fractions of its size. The thin metal is lost at this resolution. */
const LENSES = [
  { x: 0.399, y: 0.407, rx: 0.077, ry: 0.0715 },
  { x: 0.62, y: 0.407, rx: 0.078, ry: 0.072 }
];
const BARS = [
  { from: 0.474, to: 0.544, y: 0.38, slope: 0 },
  { from: 0.263, to: 0.324, y: 0.393, slope: 0 },
  { from: 0.696, to: 0.739, y: 0.393, slope: 0.35 }
];

function isGlasses(u, v, cols, rows) {
  return (
    LENSES.some(
      ({ x, y, rx, ry }) => Math.abs(Math.hypot((u - x) / rx, (v - y) / ry) - 1) * 0.075 < 0.72 / cols
    ) ||
    BARS.some(
      ({ from, to, y, slope }) => u > from && u < to && Math.abs(v - y - (u - from) * slope) < 0.5 / rows
    )
  );
}

/** Photo on a transparent ground: contrast comes from what is around each cell, not from the light alone. */
async function convert(source, target, cols, rows) {
  const cells = await readCells(source, cols, rows);
  const at = (col, row) =>
    col < 0 || row < 0 || col >= cols || row >= rows ? undefined : cells[row * cols + col];

  /** Average light around a cell, `reach` rows away. Cells are about 1.8 times taller than wide. */
  function lightAround(col, row, reach) {
    let sum = 0;
    let weights = 0;
    for (let dy = -Math.ceil(reach); dy <= reach; dy++) {
      for (let dx = -Math.ceil(reach * 1.8); dx <= reach * 1.8; dx++) {
        const near = at(col + dx, row + dy);
        if (!near) continue;
        const weight = Math.exp((-2 * ((dx / 1.8) ** 2 + dy ** 2)) / reach ** 2);
        sum += near.light * weight;
        weights += weight;
      }
    }
    return sum / weights;
  }

  const px = cells.map((cell, i) => {
    if (!cell) return encodeCell({ luminance: 0, accent: false });
    const col = i % cols;
    const row = Math.floor(i / cols);
    const u = (col + 0.5) / cols;
    const v = (row + 0.5) / rows;
    if (isGlasses(u, v, cols, rows)) return encodeCell({ luminance: 0.8, accent: true });

    const isShirt = v > 0.78 && cell.saturation < 0.16;
    // Positive where the cell is darker than what surrounds it.
    const contrastWithin = reach => Math.log((lightAround(col, row, reach) + 0.04) / (cell.light + 0.04));
    let luminance = isShirt
      ? 0.4 + Math.max(0, contrastWithin(1.6)) * 2
      : inkFor(cell.light) + contrastWithin(4) * 0.4 + contrastWithin(1.6) * 0.6;
    const isOutline = [at(col - 1, row), at(col + 1, row), at(col, row - 1), at(col, row + 1)].includes(null);
    if (isOutline) luminance = Math.max(luminance, 0.42);
    return encodeCell({ luminance: Math.max(1 / 15, luminance), accent: false });
  });
  await writeFile(file(target), `${JSON.stringify({ w: cols, h: rows, px: px.join('') })}\n`);
  console.log(`${target}: ${cols}x${rows}`);
}

const data = 'src/lib/ascii/data';
await Promise.all([
  convert('src/assets/portrait.png', `${data}/avatar.json`, 136, 75),
  convert('src/assets/portrait.png', `${data}/avatar-small.json`, 112, 62)
]);
