import {
  CharGrid,
  clamp,
  ease,
  hash,
  PALETTES,
  type PaletteName,
  PointerTracker,
  type SceneFactory,
  smoothstep
} from '../core';
import { type Shard, Shatter, WATER_LEVEL } from '../shatter';
import { pieceCenters, type SolidName, type SplitSolid, sampleSolid, splitSolid } from '../solids';

export interface SeaOptions {
  palette?: PaletteName;
  /** A 3D solid that stands in the water. */
  solid?: SolidName;
}

interface Layout {
  centerX: number;
  /** Fraction of the height where the water starts. */
  horizon: number;
  /** Pixels per unit of the solid. */
  scale: number;
}

function layoutFor(solid: SolidName | undefined, width: number, height: number): Layout {
  if (solid === 'M') {
    return width > 820
      ? { centerX: 0.735, horizon: 0.66, scale: Math.min(width * 0.18, height * 0.33) }
      : { centerX: 0.5, horizon: 0.42, scale: Math.min(width * 0.33, height * 0.19) };
  }
  if (solid === '404') return { centerX: 0.5, horizon: 0.5, scale: Math.min(width * 0.165, height * 0.235) };
  return { centerX: 0.5, horizon: 0.12, scale: 0 };
}

const CAMERA = 4.6;
/** Upward speed of a jump, in units of the solid per second. */
const JUMP_SPEED = 2.4;
const JUMP_FREQUENCY = 5.5;
const JUMP_DAMPING = 1.3;

interface Ring {
  start: number;
  force: number;
  /** Column of its centre, in pixels. */
  x: number;
}

interface Drop {
  x: number;
  y: number;
  speedX: number;
  speedY: number;
}

/** Water in perspective, optionally with a lit solid and its reflection. */
export const createSea: SceneFactory<SeaOptions> = (scene, { palette = 'dark', solid }) => {
  const host = scene.canvas.parentElement ?? scene.canvas;
  const grid = new CharGrid(scene, width => clamp(width / 112, 9, 13));
  const pointer = new PointerTracker(host);
  const gain = palette === 'accent' ? 1.5 : 1;
  let layout: Layout = { centerX: 0.5, horizon: 0.12, scale: 0 };
  let waterline = 0;
  let points = new Float32Array(0);
  /** Distance between samples, in units of the solid. */
  let sampleStep = 1;
  let quiet = new Float32Array(0);

  // The solid jumps like a buoy: a damped spring around the waterline, with a full turn in the air.
  const button = host.querySelector<HTMLButtonElement>('button[data-solid]');
  let clock = 0;
  let lift = 0;
  let speed = 0;
  let spin = 0;
  let spinTarget = 0;
  let glow = 0;
  let isInverted = false;
  let rings: Ring[] = [];
  let drops: Drop[] = [];

  // Clicked many times in a row, the solid breaks and rebuilds itself.
  const centers = solid ? pieceCenters(solid) : [];
  const shatter = new Shatter(centers, { onCross: crossWater, onReturn: faceForward, onWhole: seal });
  let split: SplitSolid | undefined;
  let yaw = 0;
  let flash = 0;

  function onClick(event: MouseEvent) {
    if (scene.reducedMotion()) {
      isInverted = !isInverted;
      frame(clock, 0);
      return;
    }
    if (!shatter.hit(clock)) return;
    const isLeft = event.detail > 0 && event.offsetX < (button?.offsetWidth ?? 0) / 2;
    spinTarget += isLeft ? -Math.PI * 2 : Math.PI * 2;
    speed = JUMP_SPEED;
    splash(0.6, 40);
  }

  /** Throws drops and a ring from the water. The offset and the spread are in units of the solid. */
  function splash(force: number, count: number, offset = 0, spread = 1.2) {
    const x = layout.centerX * grid.width + offset * layout.scale;
    // Rings cost time on every cell of water, so pieces that fall together share one.
    const last = rings.at(-1);
    if (!last || spread > 1 || clock - last.start > 0.16) rings.push({ start: clock, force, x });
    for (let i = 0; i < count; i++) {
      const side = Math.random() * 2 - 1;
      drops.push({
        x: x + side * layout.scale * spread,
        y: waterline * grid.cellHeight,
        speedX: side * layout.scale * (0.5 + Math.random() * 1.3) * force,
        speedY: -layout.scale * (0.8 + Math.random() ** 2 * 3.2) * force
      });
    }
  }

  /** Where a piece is across the water, once the turn of the whole solid is applied. */
  const acrossOf = (shard: Shard) => (shard.centerX + shard.x) * Math.cos(yaw) + shard.z * Math.sin(yaw);

  function crossWater(shard: Shard, isFalling: boolean) {
    if (isFalling) splash(0.65, 26, acrossOf(shard), 0.22);
    else splash(0.35, 10, acrossOf(shard), 0.18);
  }

  function shatterSolid() {
    shatter.breakApart(lift, yaw);
    spinTarget = spin;
    flash = 1;
    for (const shard of shatter.shards) {
      for (let i = 0; i < 7; i++) {
        drops.push({
          x: layout.centerX * grid.width + acrossOf(shard) * layout.scale,
          y: waterline * grid.cellHeight - (shard.centerY + lift - WATER_LEVEL) * layout.scale,
          speedX: (acrossOf(shard) * 1.6 + Math.random() * 2 - 1) * layout.scale,
          speedY: (Math.random() * 2.4 - 2.2) * layout.scale
        });
      }
    }
    lift = speed = 0;
  }

  /** Drops what was left of the turn while nothing is in sight. */
  function faceForward() {
    spin = spinTarget = 0;
  }

  /** The last piece pushes the solid down into the water. */
  function seal() {
    flash = 1;
    speed = -1.3;
    splash(1, 150);
  }

  function moveSolid(time: number, delta: number) {
    clock = time;
    if (scene.reducedMotion()) shatter.reset();
    shatter.step(time, delta);
    if (!shatter.isBroken) {
      const before = lift;
      speed += (-lift * JUMP_FREQUENCY ** 2 - speed * 2 * JUMP_DAMPING) * delta;
      lift += speed * delta;
      if (before > 0 && lift <= 0 && speed < -0.7) splash(Math.min(1, -speed / 1.5), 150);
      if (shatter.isLeaping && speed <= 0) shatterSolid();
    }
    flash *= Math.exp(-delta * 3);
    if (button) button.style.cursor = shatter.isBroken ? 'default' : '';
    spin += (spinTarget - spin) * (1 - Math.exp(-delta * 3.4));
    const isAimed = button?.matches(':hover, :focus-visible') ?? false;
    glow += ((isAimed ? 1 : 0) - glow) * ease(0.16, delta);

    rings = rings.filter(ring => time - ring.start < 4);
    for (const drop of drops) {
      drop.speedY += layout.scale * 5.2 * delta;
      drop.x += drop.speedX * delta;
      drop.y += drop.speedY * delta;
    }
    drops = drops.filter(drop => drop.y <= waterline * grid.cellHeight + 1);
  }

  function drawDrops() {
    for (const { x, y, speedY } of drops) {
      const col = Math.floor(x / grid.cellWidth);
      const row = Math.floor(y / grid.cellHeight);
      if (col < 0 || row < 0 || col >= grid.cols || row >= grid.rows) continue;
      const cell = row * grid.cols + col;
      const pace = Math.abs(speedY) / layout.scale;
      grid.luminance[cell] = Math.min(1, 0.55 + pace * 0.25);
      // Fast drops are white foam, slow ones take the colour of the water.
      grid.material[cell] = pace > 1 ? 0 : 1;
    }
  }

  function placeButton() {
    if (!button) return;
    const halfWidth = layout.scale * (solid === '404' ? 2.15 : 1.05);
    const bottom = waterline * grid.cellHeight;
    const top = bottom - layout.scale * 1.9;
    // Percentages keep it inside the page while the window narrows, before the next resize runs.
    const share = halfWidth / grid.width;
    button.style.left = `${(layout.centerX - share) * 100}%`;
    button.style.top = `${top}px`;
    button.style.width = `${share * 200}%`;
    button.style.height = `${bottom - top}px`;
    button.hidden = false;
  }
  button?.addEventListener('click', onClick);

  /** Fades the scene out around elements marked with data-quiet, to keep their text readable. */
  function measureQuiet() {
    quiet = new Float32Array(grid.cols * grid.rows).fill(1);
    const origin = scene.canvas.getBoundingClientRect();
    const fade = grid.width > 820 ? 60 : 90;
    for (const element of host.querySelectorAll('[data-quiet]')) {
      const box = element.getBoundingClientRect();
      const left = box.left - origin.left;
      const right = box.right - origin.left;
      const top = box.top - origin.top;
      const bottom = box.bottom - origin.top;
      for (let row = 0; row < grid.rows; row++) {
        const y = row * grid.cellHeight;
        const dy = Math.max(top - y, 0, y - bottom) * 1.4;
        for (let col = 0; col < grid.cols; col++) {
          const x = col * grid.cellWidth;
          const dx = Math.max(left - x, 0, x - right);
          const cell = row * grid.cols + col;
          quiet[cell] = Math.min(quiet[cell], smoothstep((Math.hypot(dx, dy) - 12) / fade));
        }
      }
    }
  }

  function drawSolid(time: number) {
    yaw = Math.sin(time * 0.45) * 0.42 - 0.3 + (pointer.x - 0.5) * 0.9 + spin;
    const pitch = 0.1 + (pointer.y - 0.4) * 0.35;
    const bob = Math.sin(time * 0.8) * 0.035 + lift + glow * 0.04;
    const cosYaw = Math.cos(yaw);
    const sinYaw = Math.sin(yaw);
    const cosPitch = Math.cos(pitch);
    const sinPitch = Math.sin(pitch);
    const originX = layout.centerX * grid.width;
    const originY = waterline * grid.cellHeight + layout.scale * WATER_LEVEL;
    const lightX = pointer.presence * (pointer.x - layout.centerX) * 2.6 - 0.35;
    const lightY = (0.35 - pointer.y) * 2 + 0.7;
    const lightZ = 2;
    const { isBroken, hasCracks, tension } = shatter;
    if (solid && (isBroken || hasCracks)) split ??= splitSolid(solid, points, centers, sampleStep);
    const samples = isBroken && split ? split.points : points;

    for (let i = 0; i < samples.length; i += 6) {
      let px = samples[i];
      let py = samples[i + 1];
      let pz = samples[i + 2];
      let pnx = samples[i + 3];
      let pny = samples[i + 4];
      let pnz = samples[i + 5];
      const isSide = pnz === 0;
      const isCrack = hasCracks && split !== undefined && tension > split.crack[i / 6];
      if (isBroken && split) {
        const shard = shatter.shards[split.owner[i / 6]];
        const m = shard.matrix;
        const fromX = px - shard.centerX;
        const fromY = py - shard.centerY;
        px = m[0] * fromX + m[1] * fromY + m[2] * pz + shard.centerX + shard.x;
        py = m[3] * fromX + m[4] * fromY + m[5] * pz + shard.centerY + shard.y;
        pz = m[6] * fromX + m[7] * fromY + m[8] * pz + shard.z;
        const normalX = pnx;
        const normalY = pny;
        pnx = m[0] * normalX + m[1] * normalY + m[2] * pnz;
        pny = m[3] * normalX + m[4] * normalY + m[5] * pnz;
        pnz = m[6] * normalX + m[7] * normalY + m[8] * pnz;
      }

      const x = px * cosYaw + pz * sinYaw;
      const turned = -px * sinYaw + pz * cosYaw;
      const y = py * cosPitch - turned * sinPitch + bob;
      // A crack wins over the surface around it when both fall in the same cell.
      const z = py * sinPitch + turned * cosPitch + (isCrack ? 0.01 : 0);
      const nx = pnx * cosYaw + pnz * sinYaw;
      const turnedNormal = -pnx * sinYaw + pnz * cosYaw;
      const ny = pny * cosPitch - turnedNormal * sinPitch;
      const nz = pny * sinPitch + turnedNormal * cosPitch;
      if (nx * -x + ny * -y + nz * (CAMERA - z) < 0) continue;

      const perspective = CAMERA / (CAMERA - z);
      const col = Math.floor((originX + x * perspective * layout.scale) / grid.cellWidth);
      const row = Math.floor((originY - y * perspective * layout.scale) / grid.cellHeight);
      if (col < 0 || row < 0 || col >= grid.cols || row >= grid.rows) continue;
      if (row > waterline + Math.sin(col * 0.22 + time * 1.6) * 0.9) continue;
      const cell = row * grid.cols + col;
      if (z <= grid.depth[cell]) continue;
      grid.depth[cell] = z;

      const dx = lightX - x;
      const dy = lightY - y;
      const dz = lightZ - z;
      const distance = Math.hypot(dx, dy, dz);
      const diffuse = Math.max(0, (dx * nx + dy * ny + dz * nz) / distance);
      const light = isSide
        ? 0.3 + (diffuse * 0.7) / (1 + 0.08 * distance * distance)
        : 0.2 + (1.3 * diffuse) / (1 + 0.2 * distance * distance) + 0.25 * diffuse ** 14;
      grid.luminance[cell] = (isCrack ? 0.85 : light) + glow * 0.16 + flash * 0.5;
      grid.material[cell] = isSide === isInverted && !isCrack ? 0 : 1;
    }
  }

  function star(row: number, col: number, time: number) {
    const seed = hash(col, row);
    return seed < 0.007 ? 0.1 + 0.18 * (0.5 + 0.5 * Math.sin(time * 1.3 + seed * 9000)) : 0;
  }

  function water(row: number, col: number, time: number, horizonRow: number) {
    const near = (row - horizonRow + 0.5) / (grid.rows - horizonRow);
    const distance = 1 / (near + 0.09);
    const x = (((col / grid.cols - layout.centerX) * grid.width) / 640) * distance;
    const z = distance * 1.5;
    const swell =
      Math.sin(x * 2.1 + z * 1.5 + time * 1.1) +
      0.7 * Math.sin(-x * 1.4 + z * 2.9 - time * 0.9) +
      0.4 * Math.sin(x * 4.6 + z * 0.9 + time * 1.8);
    let light = clamp(swell / 4.2 + 0.5, 0, 1) ** 2.3 * (0.3 + 0.62 * Math.sqrt(near));

    if (pointer.presence > 0.02) {
      const dx = (col / grid.cols - pointer.x) * grid.width;
      const dy = (row / grid.rows - pointer.y) * grid.height * 2.4;
      const reach = Math.hypot(dx, dy);
      const ripple = Math.max(0, Math.sin(reach * 0.055 - time * 6)) * Math.exp(-reach / 130);
      light += pointer.presence * 0.5 * ripple;
    }
    for (const { start, force, x: ringX } of rings) {
      const age = time - start;
      const dx = (col / grid.cols) * grid.width - ringX;
      const dy = (row - waterline) * grid.cellHeight * 2.6;
      const behind = age * 330 - Math.hypot(dx, dy) + layout.scale * 0.5;
      if (behind < 0) continue;
      const wave = Math.max(0, Math.sin(behind * 0.05)) * Math.exp(-behind / 170);
      light += 1.3 * force * wave * Math.exp(-age * 0.75);
    }
    light *= gain;

    if (solid && row > waterline) {
      const below = row - waterline;
      const mirroredRow = Math.round(2 * waterline - row - 1);
      const mirroredCol = Math.round(col + Math.sin(row * 1.1 + time * 2.6) * (0.6 + below * 0.16));
      if (mirroredRow >= 0 && mirroredCol >= 0 && mirroredCol < grid.cols) {
        const source = mirroredRow * grid.cols + mirroredCol;
        if (grid.depth[source] > -Infinity) {
          light = Math.max(light, grid.luminance[source] * (0.85 - (below / grid.rows) * 1.6));
        }
      }
    }
    return light;
  }

  function frame(time: number, delta: number) {
    pointer.step(delta);
    grid.clear();
    const horizonRow = Math.round(layout.horizon * grid.rows);
    if (solid) {
      moveSolid(time, delta);
      drawSolid(time);
    }
    for (let row = 0; row < grid.rows; row++) {
      for (let col = 0; col < grid.cols; col++) {
        const cell = row * grid.cols + col;
        if (grid.depth[cell] === -Infinity && quiet[cell] > 0) {
          if (row >= horizonRow) {
            grid.luminance[cell] = water(row, col, time, horizonRow);
            grid.material[cell] = 1;
          } else if (solid) {
            grid.luminance[cell] = star(row, col, time);
          }
        }
      }
    }
    drawDrops();
    for (let cell = 0; cell < quiet.length; cell++) grid.luminance[cell] *= quiet[cell];
    grid.paint(PALETTES[palette]);
  }

  return {
    still: 2.4,
    animated: true,
    resize() {
      if (!grid.resize()) return false;
      layout = layoutFor(solid, grid.width, grid.height);
      if (solid) {
        waterline = Math.round(layout.horizon * grid.rows + 3 + grid.rows * 0.03);
        sampleStep = (grid.cellWidth / layout.scale) * 0.62;
        points = sampleSolid(solid, sampleStep);
        split = undefined;
      }
      placeButton();
      measureQuiet();
      return true;
    },
    frame,
    dispose() {
      pointer.dispose();
      button?.removeEventListener('click', onClick);
    }
  };
};
