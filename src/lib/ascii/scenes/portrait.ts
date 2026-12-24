import {
  clamp,
  ease,
  fitCanvas,
  get2d,
  hash,
  PALETTES,
  type PictureData,
  RAMP,
  readPixel,
  type SceneFactory,
  shade
} from '../core';
import { createGlyphBatch } from '../glyph-batch';

export interface PortraitOptions {
  data: PictureData;
  /** Coarser version for narrow screens. */
  smallData: PictureData;
}

/** Room around the picture, as a fraction of its width, for characters that fly off. */
export const PORTRAIT_BLEED = 0.14;

const EYES = [
  [0.335, 0.43],
  [0.512, 0.43]
] as const;
const AWAY = -1e4;
const LAST = RAMP.length - 1;

/** A portrait that blinks, turns to the pointer, parts around it and bursts on click. */
export const createPortrait: SceneFactory<PortraitOptions> = (scene, { data, smallData }) => {
  const { canvas } = scene;
  const batch = createGlyphBatch(canvas, data.w * data.h);
  const target: HTMLElement = canvas.closest('button') ?? canvas;
  const [ink, accent] = PALETTES.light;
  const sprites = document.createElement('canvas');

  let picture = data;
  let luminance = new Float32Array(0);
  let accented = new Uint8Array(0);
  // Offset and velocity of each character from its place in the picture.
  let offsetX = new Float32Array(0);
  let offsetY = new Float32Array(0);
  let speedX = new Float32Array(0);
  let speedY = new Float32Array(0);
  let size = 0;
  let density = 1;
  let cellWidth = 0;
  let cellHeight = 0;
  /** Side of a sprite, in device pixels. */
  let tile = 0;
  let tinted = false;
  const pointer = { x: AWAY, y: AWAY };
  const turn = { x: 0, y: 0, targetX: 0, targetY: 0 };

  function load(next: PictureData) {
    if (next === picture && luminance.length) return;
    picture = next;
    const count = next.w * next.h;
    luminance = new Float32Array(count);
    accented = new Uint8Array(count);
    for (let i = 0; i < count; i++) {
      const pixel = readPixel(next, i);
      luminance[i] = pixel.luminance;
      accented[i] = pixel.accent ? 1 : 0;
    }
    offsetX = new Float32Array(count);
    offsetY = new Float32Array(count);
    speedX = new Float32Array(count);
    speedY = new Float32Array(count);
  }

  /** Pre-draws every character in every shade: copying a picture is cheaper than drawing text. */
  function drawSprites() {
    tile = Math.ceil(cellHeight * 1.3 * density);
    sprites.width = tile * RAMP.length;
    sprites.height = tile * 8;
    const sheet = get2d(sprites);
    sheet.font = `500 ${(cellWidth / 0.6) * 1.08 * density}px ${scene.font}`;
    sheet.textAlign = 'center';
    sheet.textBaseline = 'middle';
    [...ink, ...accent].forEach((color, row) => {
      sheet.fillStyle = color;
      for (let i = 1; i < RAMP.length; i++) sheet.fillText(RAMP[i], (i + 0.5) * tile, (row + 0.5) * tile);
    });
    batch.load(sprites, tile);
  }

  function locate(event: MouseEvent) {
    const box = target.getBoundingClientRect();
    return { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height };
  }

  function onMove(event: PointerEvent) {
    const { x, y } = locate(event);
    turn.targetX = (x - 0.5) * 2;
    turn.targetY = (y - 0.45) * 2;
    pointer.x = x * size;
    pointer.y = y * size;
  }

  function onLeave() {
    turn.targetX = turn.targetY = 0;
    pointer.x = pointer.y = AWAY;
  }

  function onClick(event: MouseEvent) {
    if (scene.reducedMotion()) {
      tinted = !tinted;
      frame(0, 0);
      return;
    }
    // Keyboard clicks have no position, so they burst from the centre.
    const origin = event.detail ? locate(event) : { x: 0.5, y: 0.45 };
    for (let i = 0; i < luminance.length; i++) {
      const dx = ((i % picture.w) + 0.5) * cellWidth - origin.x * size;
      const dy = (Math.floor(i / picture.w) + 0.5) * cellHeight - origin.y * size;
      const distance = Math.hypot(dx, dy) + 8;
      const force = size * 0.075 * (0.5 + Math.random()) * Math.exp(-distance / (size * 0.55));
      speedX[i] += (dx / distance) * force + (Math.random() - 0.5) * 5;
      speedY[i] += (dy / distance) * force + (Math.random() - 0.5) * 5;
    }
  }

  /** The strengths are per 50 ms, and `steps` says how many of those have passed. */
  function moveCharacter(i: number, col: number, row: number, steps: number, damping: number) {
    const dx = (col + 0.5) * cellWidth + offsetX[i] - pointer.x;
    const dy = (row + 0.5) * cellHeight + offsetY[i] - pointer.y;
    const distance = Math.hypot(dx, dy);
    const reach = size * 0.17;
    if (distance < reach) {
      const push = (1 - distance / reach) * 8 * steps;
      speedX[i] += (dx / (distance + 1)) * push;
      speedY[i] += (dy / (distance + 1)) * push;
    }
    speedX[i] = (speedX[i] - offsetX[i] * 0.085 * steps) * damping;
    speedY[i] = (speedY[i] - offsetY[i] * 0.085 * steps) * damping;
    offsetX[i] += speedX[i] * steps;
    offsetY[i] += speedY[i] * steps;
  }

  function closeEyes(u: number, v: number, light: number) {
    for (const [eyeU, eyeV] of EYES) {
      const x = (u - eyeU) / 0.05;
      const y = (v - eyeV) / 0.042;
      if (x * x + y * y < 1) return Math.abs(y) < 0.26 ? 0.9 : 0.09;
    }
    return light;
  }

  function frame(time: number, delta: number) {
    turn.x += (turn.targetX - turn.x) * ease(0.12, delta);
    turn.y += (turn.targetY - turn.y) * ease(0.12, delta);
    const steps = delta * 20;
    const damping = 0.8 ** steps;
    batch.clear();
    const isStill = scene.reducedMotion();
    const isBlinking = !isStill && (time % 4.6 < 0.16 || (time % 13.8 > 0.32 && time % 13.8 < 0.46));
    const margin = size * PORTRAIT_BLEED;
    const { w, h } = picture;

    for (let row = 0; row < h; row++) {
      for (let col = 0; col < w; col++) {
        const i = row * w + col;
        if (steps) moveCharacter(i, col, row, steps, damping);

        // Reading further from the pointer where the face is closer makes the head turn.
        const u = (col + 0.5) / w;
        const v = (row + 0.5) / h;
        const closeness = Math.exp(-((u - 0.46) ** 2 / 0.07 + (v - 0.4) ** 2 / 0.1));
        const breath = isStill ? 0 : Math.sin(time * 1.3) * 0.004 * (1 - v);
        const sourceCol = Math.round((u - turn.x * 0.085 * closeness) * w - 0.5);
        const sourceRow = Math.round((v - turn.y * 0.06 * closeness + breath) * h - 0.5);
        if (sourceCol < 0 || sourceRow < 0 || sourceCol >= w || sourceRow >= h) continue;
        const source = sourceRow * w + sourceCol;
        let light = luminance[source];
        if (light <= 0) continue;

        if (isBlinking) light = closeEyes((sourceCol + 0.5) / w, (sourceRow + 0.5) / h, light);
        if (!isStill) {
          const isInk = light > 0.4;
          const sweep = Math.max(0, Math.sin((u + v * 0.8) * 7 - time * 1.7)) - 0.6;
          const flicker = hash(col + Math.floor(time * 5), row) - 0.5;
          light += (isInk ? 0.2 : 0.05) * sweep + (isInk ? 0.1 : 0.03) * flicker;
        }
        light = clamp(light, 0.08, 1);

        const isAccent = tinted || accented[source] === 1 || Math.hypot(offsetX[i], offsetY[i]) > cellWidth;
        const spriteRow = isAccent ? 4 + Math.max(1, shade(light)) : shade(light);
        batch.add(
          (margin + (col + 0.5) * cellWidth + offsetX[i]) * density,
          (margin + (row + 0.5) * cellHeight + offsetY[i]) * density,
          Math.max(1, Math.round(light * LAST)),
          spriteRow
        );
      }
    }
    batch.flush();
  }

  target.addEventListener('pointermove', onMove);
  target.addEventListener('pointerleave', onLeave);
  target.addEventListener('click', onClick);

  return {
    still: 1,
    animated: true,
    resize() {
      const box = fitCanvas(canvas);
      if (!box) return false;
      density = box.density;
      size = box.width / (1 + 2 * PORTRAIT_BLEED);
      load(size < 440 ? smallData : data);
      cellWidth = size / picture.w;
      cellHeight = size / picture.h;
      drawSprites();
      return true;
    },
    frame,
    dispose() {
      batch.dispose();
      target.removeEventListener('pointermove', onMove);
      target.removeEventListener('pointerleave', onLeave);
      target.removeEventListener('click', onClick);
    }
  };
};
