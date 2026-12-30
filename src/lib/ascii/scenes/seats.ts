import { CharGrid, clamp, hash, type SceneFactory } from '../core';

export interface SeatsOptions {
  stage: string;
}

const ROWS = 9;
const AISLE = 2;
const FREE = 0;
const HELD = 1;
const SOLD = 2;
/** Picked by the visitor. Only another click releases it. */
const MINE = 3;
const LOOK = {
  [FREE]: ['[ ]', '#5e5e5e'],
  [HELD]: ['[x]', '#0384fc'],
  [SOLD]: ['[#]', '#8a8a8a'],
  [MINE]: ['[x]', '#000000']
} as const;
type Seat = keyof typeof LOOK;

/** A seat map where places are held, sold and released, and the visitor can pick the free ones. */
export const createSeats: SceneFactory<SeatsOptions> = (scene, { stage }) => {
  const { canvas } = scene;
  const isWide = (width: number) => width > 900;
  const grid = new CharGrid(
    scene,
    width => (isWide(width) ? clamp(width / 70, 7.5, 17) : clamp(width / 38, 7.5, 17)),
    1.3
  );
  let pointer: { x: number; y: number } | undefined;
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

  function measure() {
    const lineHeight = grid.fontSize * 1.75;
    const mapWidth = (cols * 3 + AISLE) * grid.cellWidth;
    return {
      lineHeight,
      mapWidth,
      left: (grid.width - mapWidth) / 2,
      top: (grid.height - (ROWS + 2.6) * lineHeight) / 2
    };
  }

  /** Top left corner of a seat's characters. */
  function placeOf(seat: number, { left, top, lineHeight }: ReturnType<typeof measure>) {
    const col = seat % cols;
    const row = Math.floor(seat / cols);
    const offset = (col - (cols - 1) / 2) / cols;
    return {
      x: left + (col * 3 + (col >= cols / 2 ? AISLE : 0)) * grid.cellWidth,
      y: top + (row + 2.8 - offset * offset * 3.2) * lineHeight
    };
  }

  /** The seat at a point of the window, or -1. */
  function seatAt(point: { x: number; y: number }) {
    const box = canvas.getBoundingClientRect();
    const layout = measure();
    return seats.findIndex((_, seat) => {
      const { x, y } = placeOf(seat, layout);
      return (
        Math.abs(point.x - box.left - x - grid.cellWidth * 1.5) < grid.cellWidth * 1.5 &&
        Math.abs(point.y - box.top - y - grid.fontSize / 2) < layout.lineHeight / 2
      );
    });
  }

  const isPickable = (seat: number) => seats[seat] === FREE || seats[seat] === MINE;

  /** The crowd leaves alone the visitor's seats and the one being pointed at. */
  function trade(time: number, pointed: number) {
    if (time - lastChange <= 0.35) return;
    lastChange = time;
    const change = (seat: number, next: (current: Seat) => Seat) => {
      if (seat !== pointed && seats[seat] !== MINE) seats[seat] = next(seats[seat]);
    };
    const seat = Math.floor(hash(Math.floor(time * 3), 7) * seats.length);
    change(seat, current => {
      if (current === FREE) return HELD;
      // Half of the held seats are bought, and sold ones stay sold.
      return current === HELD && hash(seat, time) >= 0.5 ? FREE : SOLD;
    });
    if (hash(time, 1) < 0.35) change(Math.floor(hash(time, 2) * seats.length), () => FREE);
  }

  function render(pointed: number) {
    const { context, cellWidth, fontSize } = grid;
    const layout = measure();
    context.clearRect(0, 0, grid.width, grid.height);
    const bar = '='.repeat(11);
    const title = `${bar} ${stage} ${bar}`;
    context.fillStyle = '#b4b4b4';
    context.fillText(title, layout.left + (layout.mapWidth - title.length * cellWidth) / 2, layout.top);

    seats.forEach((state, seat) => {
      const { x, y } = placeOf(seat, layout);
      let [text, color]: readonly [string, string] = LOOK[state];
      if (state === MINE) {
        context.fillStyle = '#ffffff';
        context.fillRect(x, y - fontSize * 0.2, cellWidth * 3, fontSize * 1.4);
      } else if (seat === pointed) {
        color = '#ffffff';
        if (state === FREE) text = '[o]';
      }
      context.fillStyle = color;
      context.fillText(text, x, y);
    });
    canvas.style.cursor = isPickable(pointed) ? 'pointer' : '';
  }

  function onMove(event: PointerEvent) {
    pointer = { x: event.clientX, y: event.clientY };
    // With reduced motion no frame comes by itself.
    if (scene.reducedMotion()) render(seatAt(pointer));
  }
  function onLeave() {
    pointer = undefined;
    if (scene.reducedMotion()) render(-1);
  }
  function onClick(event: MouseEvent) {
    // Clicks come rounded to whole pixels, which near an edge would pick the neighbour of the lit seat.
    const seat = seatAt(pointer ?? { x: event.clientX, y: event.clientY });
    if (!isPickable(seat)) return;
    seats[seat] = seats[seat] === MINE ? FREE : MINE;
    render(pointer ? seat : -1);
  }
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('click', onClick);

  return {
    still: 0,
    animated: true,
    resize() {
      if (!grid.resize()) return false;
      open(isWide(grid.width) ? 36 : 14);
      return true;
    },
    frame(time) {
      const pointed = pointer ? seatAt(pointer) : -1;
      trade(time, pointed);
      render(pointed);
    },
    dispose() {
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('click', onClick);
    }
  };
};
