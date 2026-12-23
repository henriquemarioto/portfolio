import { CharGrid, clamp, hash, RAMP, type SceneFactory } from '../core';

export interface EdgeOptions {
  /** Colour of the section below. */
  color: string;
}

/** Waves of characters that thicken until they become the next section's background. */
export const createEdge: SceneFactory<EdgeOptions> = (scene, { color }) => {
  const grid = new CharGrid(scene, width => clamp(width / 112, 9, 13));
  const last = RAMP.length - 1;

  const crest = (x: number, time: number) =>
    0.46 +
    0.17 * Math.sin(x + time * 0.55) +
    0.1 * Math.sin(x * 2.3 - time * 0.8) +
    0.04 * Math.sin(x * 5.1 + time * 1.4);

  return {
    still: 1,
    animated: true,
    resize: () => grid.resize(),
    frame(time) {
      const { context, cols, rows, cellWidth, cellHeight } = grid;
      context.clearRect(0, 0, grid.width, grid.height);
      context.fillStyle = color;
      const crests = Array.from({ length: cols }, (_, col) => crest((col * cellWidth) / 210, time));
      crests.forEach((height, col) => {
        // One block per column, on whole pixels, so no seams show between cells.
        const firstFull = Math.max(0, Math.ceil((height + 0.58 / 2.6) * rows - 0.5));
        const left = Math.floor(col * cellWidth);
        const top = Math.floor(firstFull * cellHeight);
        context.fillRect(left, top, Math.ceil((col + 1) * cellWidth) - left, grid.height - top);
      });
      for (let row = 0; row < rows; row++) {
        let line = '';
        for (let col = 0; col < cols; col++) {
          const density = ((row + 0.5) / rows - crests[col]) * 2.6 + 0.42;
          if (density <= 0 || density >= 1) {
            line += ' ';
          } else {
            line += RAMP[clamp(Math.round((density + (hash(col, row) - 0.5) * 0.16) * last), 0, last)];
          }
        }
        context.fillText(line, 0, row * cellHeight);
      }
    }
  };
};
