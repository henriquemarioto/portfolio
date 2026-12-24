// Turns pictures into the character data used by src/lib/ascii. Run with: npm run ascii
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const root = new URL('..', import.meta.url);
const file = path => new URL(path, root).pathname;
const clamp = value => Math.min(1, Math.max(0, value));

/** One cell: luminance 0..1, and whether it takes the accent colour. */
function encodeCell({ luminance, accent }) {
  return String.fromCharCode((accent ? 65 : 97) + Math.round(clamp(luminance) * 15));
}

async function convert(source, target, cols, rows, readCell) {
  const { data, info } = await sharp(file(source)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let px = '';
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const pixels = [];
      const right = Math.floor(((col + 1) * info.width) / cols);
      const bottom = Math.floor(((row + 1) * info.height) / rows);
      for (let y = Math.floor((row * info.height) / rows); y < bottom; y++) {
        for (let x = Math.floor((col * info.width) / cols); x < right; x++) {
          const i = (y * info.width + x) * 4;
          pixels.push([data[i], data[i + 1], data[i + 2], data[i + 3]]);
        }
      }
      px += encodeCell(readCell(pixels));
    }
  }
  await writeFile(file(target), `${JSON.stringify({ w: cols, h: rows, px })}\n`);
  console.log(`${target}: ${cols}x${rows}`);
}

const luminanceOf = ([r, g, b]) => (0.3 * r + 0.59 * g + 0.11 * b) / 255;
const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length;
const channel = (pixels, index) => mean(pixels.map(pixel => pixel[index]));

/** Light interface: the background goes empty, and boxes and text become dense. */
function screenshot(pixels) {
  const color = [channel(pixels, 0), channel(pixels, 1), channel(pixels, 2)];
  const light = luminanceOf(color);
  const saturation = (Math.max(...color) - Math.min(...color)) / 255;
  const ink = clamp((0.955 - light) * 1.9);
  return {
    luminance: Math.max(ink, saturation > 0.25 ? saturation / 2 : 0),
    accent: saturation > 0.45 && light > 0.25
  };
}

/** Line drawing on a transparent ground: favours the ink inside each cell and quiets the skin. */
function portrait(pixels) {
  const opaque = pixels.filter(pixel => pixel[3] > 100);
  if (opaque.length * 2 < pixels.length) return { luminance: 0, accent: false };
  const lights = opaque.map(luminanceOf).sort((a, b) => a - b);
  const average = mean(lights);
  const darkest = mean(lights.slice(0, Math.max(1, Math.floor(lights.length * 0.45))));
  const ink = 1 - (0.75 * darkest + 0.25 * average);
  const luminance = average > 0.9 ? 0.07 : ink < 0.3 ? 0.085 : 0.12 + (ink - 0.3) * 1.5;
  return { luminance: Math.max(1 / 15, luminance), accent: channel(opaque, 2) > channel(opaque, 0) + 40 };
}

const data = 'src/lib/ascii/data';
await Promise.all([
  convert('src/assets/avatar.png', `${data}/avatar.json`, 136, 75, portrait),
  convert('src/assets/avatar.png', `${data}/avatar-small.json`, 112, 62, portrait),
  convert('src/assets/projects/rabbitmq-flow/canvas.png', `${data}/rabbitmq-flow.json`, 220, 72, screenshot)
]);
