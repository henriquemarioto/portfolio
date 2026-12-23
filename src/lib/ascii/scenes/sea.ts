import {
  CharGrid,
  clamp,
  hash,
  PALETTES,
  type PaletteName,
  PointerTracker,
  type SceneFactory,
  smoothstep
} from '../core';
import { type SolidName, sampleSolid } from '../solids';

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

/** Water in perspective, optionally with a lit solid and its reflection. */
export const createSea: SceneFactory<SeaOptions> = (scene, { palette = 'dark', solid }) => {
  const host = scene.canvas.parentElement ?? scene.canvas;
  const grid = new CharGrid(scene, width => clamp(width / 112, 9, 13));
  const pointer = new PointerTracker(host);
  const gain = palette === 'accent' ? 1.5 : 1;
  let layout: Layout = { centerX: 0.5, horizon: 0.12, scale: 0 };
  let waterline = 0;
  let points = new Float32Array(0);
  let quiet = new Float32Array(0);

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
    const yaw = Math.sin(time * 0.45) * 0.42 - 0.3 + (pointer.x - 0.5) * 0.9;
    const pitch = 0.1 + (pointer.y - 0.4) * 0.35;
    const bob = Math.sin(time * 0.8) * 0.035;
    const cosYaw = Math.cos(yaw);
    const sinYaw = Math.sin(yaw);
    const cosPitch = Math.cos(pitch);
    const sinPitch = Math.sin(pitch);
    const originX = layout.centerX * grid.width;
    const originY = waterline * grid.cellHeight - layout.scale * 0.84;
    const lightX = pointer.presence * (pointer.x - layout.centerX) * 2.6 - 0.35;
    const lightY = (0.35 - pointer.y) * 2 + 0.7;
    const lightZ = 2;

    for (let i = 0; i < points.length; i += 6) {
      const px = points[i];
      const py = points[i + 1];
      const pz = points[i + 2];
      const pnx = points[i + 3];
      const pny = points[i + 4];
      const pnz = points[i + 5];
      const isSide = pnz === 0;

      const x = px * cosYaw + pz * sinYaw;
      const turned = -px * sinYaw + pz * cosYaw;
      const y = py * cosPitch - turned * sinPitch + bob;
      const z = py * sinPitch + turned * cosPitch;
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
      grid.luminance[cell] = isSide
        ? 0.3 + (diffuse * 0.7) / (1 + 0.08 * distance * distance)
        : 0.2 + (1.3 * diffuse) / (1 + 0.2 * distance * distance) + 0.25 * diffuse ** 14;
      grid.material[cell] = isSide ? 1 : 0;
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

  return {
    still: 2.4,
    animated: true,
    resize() {
      if (!grid.resize()) return false;
      layout = layoutFor(solid, grid.width, grid.height);
      if (solid) {
        waterline = Math.round(layout.horizon * grid.rows + 3 + grid.rows * 0.03);
        points = sampleSolid(solid, (grid.cellWidth / layout.scale) * 0.62);
      }
      measureQuiet();
      return true;
    },
    frame(time) {
      pointer.step();
      grid.clear();
      const horizonRow = Math.round(layout.horizon * grid.rows);
      if (solid) drawSolid(time);
      for (let row = 0; row < grid.rows; row++) {
        for (let col = 0; col < grid.cols; col++) {
          const cell = row * grid.cols + col;
          if (grid.depth[cell] === -Infinity) {
            if (row >= horizonRow) {
              grid.luminance[cell] = water(row, col, time, horizonRow);
              grid.material[cell] = 1;
            } else if (solid) {
              grid.luminance[cell] = star(row, col, time);
            }
          }
        }
      }
      for (let cell = 0; cell < quiet.length; cell++) grid.luminance[cell] *= quiet[cell];
      grid.paint(PALETTES[palette]);
    },
    dispose: () => pointer.dispose()
  };
};
