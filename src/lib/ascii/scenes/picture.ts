import {
  fitCanvas,
  get2d,
  glyph,
  PALETTES,
  type PaletteName,
  type PictureData,
  readPixel,
  type SceneFactory,
  shade
} from '../core';

export interface PictureOptions {
  data: PictureData;
  palette?: PaletteName;
}

/** A still picture drawn with characters. Small sizes merge cells to stay legible. */
export const createPicture: SceneFactory<PictureOptions> = (scene, { data, palette = 'dark' }) => {
  const context = get2d(scene.canvas);
  const [body, accent] = PALETTES[palette];

  function average(col: number, row: number, merge: number) {
    let luminance = 0;
    let accented = 0;
    for (let y = 0; y < merge; y++) {
      for (let x = 0; x < merge; x++) {
        const pixel = readPixel(data, (row * merge + y) * data.w + col * merge + x);
        luminance += pixel.luminance;
        if (pixel.accent) accented++;
      }
    }
    const count = merge * merge;
    return { luminance: luminance / count, accent: accented * 2 > count };
  }

  return {
    still: 0,
    animated: false,
    resize() {
      const size = fitCanvas(scene.canvas, context);
      if (!size) return false;
      const merge = Math.max(1, Math.round(4.6 / (size.width / data.w)));
      const cols = Math.floor(data.w / merge);
      const rows = Math.floor(data.h / merge);
      const cellWidth = size.width / cols;
      const cellHeight = size.height / rows;
      context.font = `500 ${cellWidth / 0.6}px ${scene.font}`;
      context.textBaseline = 'middle';
      context.textAlign = 'center';
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const pixel = average(col, row, merge);
          const char = glyph(pixel.luminance);
          if (char === ' ') continue;
          context.fillStyle = (pixel.accent ? accent : body)[shade(pixel.luminance)];
          context.fillText(char, (col + 0.5) * cellWidth, (row + 0.5) * cellHeight);
        }
      }
      return true;
    },
    frame() {}
  };
};
