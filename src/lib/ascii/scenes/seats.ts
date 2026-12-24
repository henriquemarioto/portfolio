import { CharGrid, clamp, hash, PointerTracker, type SceneFactory } from '../core';

export interface SeatsOptions {
  stage: string;
}

const ROWS = 9;
const AISLE = 2;
const FREE = 0;
const HELD = 1;
const SOLD = 2;
const LOOK = {
  [FREE]: ['[ ]', '#5e5e5e'],
  [HELD]: ['[x]', '#0384fc'],
  [SOLD]: ['[#]', '#8a8a8a']
} as const;
type Seat = keyof typeof LOOK;

/** A seat map where places are held, sold and released. */
export const createSeats: SceneFactory<SeatsOptions> = (scene, { stage }) => {
  const isWide = (width: number) => width > 900;
  const grid = new CharGrid(
    scene,
    width => (isWide(width) ? clamp(width / 70, 7.5, 17) : clamp(width / 38, 7.5, 17)),
    1.3
  );
  const pointer = new PointerTracker(scene.canvas.parentElement ?? scene.canvas);
  let cols = 0;
  let seats: Seat[] = [];
  let lastChange = 0;

  function open(nextCols: number) {
    if (nextCols === cols) return;
    cols = nextCols;
    seats = Array.from({ length: ROWS * cols }, (_, i) => {
      const seed = hash(i, 3);
      return seed < 0.4 ? SOLD : seed < 0.5 ? HELD : FREE;
    });
  }

  function trade(time: number) {
    if (time - lastChange <= 0.35) return;
    lastChange = time;
    const seat = Math.floor(hash(Math.floor(time * 3), 7) * seats.length);
    if (seats[seat] === FREE) seats[seat] = HELD;
    else if (seats[seat] === HELD) seats[seat] = hash(seat, time) < 0.5 ? SOLD : FREE;
    if (hash(time, 1) < 0.35) seats[Math.floor(hash(time, 2) * seats.length)] = FREE;
  }

  return {
    still: 0,
    animated: true,
    resize() {
      if (!grid.resize()) return false;
      open(isWide(grid.width) ? 36 : 14);
      return true;
    },
    frame(time, delta) {
      pointer.step(delta);
      trade(time);
      const { context, cellWidth, fontSize } = grid;
      context.clearRect(0, 0, grid.width, grid.height);
      const lineHeight = fontSize * 1.75;
      const mapWidth = (cols * 3 + AISLE) * cellWidth;
      const left = (grid.width - mapWidth) / 2;
      const top = (grid.height - (ROWS + 2.6) * lineHeight) / 2;
      const bar = '='.repeat(11);
      const title = `${bar} ${stage} ${bar}`;
      context.fillStyle = '#b4b4b4';
      context.fillText(title, left + (mapWidth - title.length * cellWidth) / 2, top);

      for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < cols; col++) {
          const offset = (col - (cols - 1) / 2) / cols;
          const x = left + (col * 3 + (col >= cols / 2 ? AISLE : 0)) * cellWidth;
          const y = top + (row + 2.8 - offset * offset * 3.2) * lineHeight;
          const isUnderPointer =
            pointer.presence > 0.3 &&
            Math.abs(pointer.x * grid.width - x - cellWidth * 1.5) < cellWidth * 1.5 &&
            Math.abs(pointer.y * grid.height - y - fontSize / 2) < lineHeight / 2;
          const [text, color] = isUnderPointer ? ['[o]', '#ffffff'] : LOOK[seats[row * cols + col]];
          context.fillStyle = color;
          context.fillText(text, x, y);
        }
      }
    },
    dispose: () => pointer.dispose()
  };
};
