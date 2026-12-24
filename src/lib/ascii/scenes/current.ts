import { CharGrid, clamp, ease, type SceneFactory, smoothstep } from '../core';

/** Faint to strong, then the colour near the pointer. */
const TONES = {
  dark: ['#232323', '#2e2e2e', '#3d3d3d', '#4d4d4d', '#0384fc'],
  light: ['#ebebeb', '#dedede', '#cfcfcf', '#bdbdbd', '#0384fc'],
  accent: ['#0373dd', '#0264c0', '#0254a2', '#024687', '#000000']
} as const;

export type Tone = keyof typeof TONES;

export interface CurrentOptions {
  tone: Tone;
}

/** Strokes for a direction, in eighths of a turn. The screen's y axis points down. */
const STROKES = ['-', '\\', '|', '/'];
const COL_STEP = 4;
const ROW_STEP = 2;
const REACH = 190;
const QUIET_FADE = 46;

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** A sparse field of strokes that follows a slow current and swirls around the pointer. */
export const createCurrent: SceneFactory<CurrentOptions> = (scene, { tone }) => {
  const host = scene.canvas.closest<HTMLElement>('[data-backdrop]') ?? scene.canvas;
  const grid = new CharGrid(scene, () => 13);
  const colors = TONES[tone];
  const range = document.createRange();
  let chars: string[] = [];
  let keys = new Int8Array(0);
  const pointer = { x: 0, y: 0, presence: 0, isOver: false };

  function onMove(event: PointerEvent) {
    if (event.pointerType === 'touch') return;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.isOver = true;
  }
  function onLeave() {
    pointer.isOver = false;
  }
  host.addEventListener('pointermove', onMove);
  host.addEventListener('pointerleave', onLeave);

  /** Areas to keep clear, on this canvas. A heading spans the page, so only its text counts. */
  function quietBoxes(origin: DOMRect) {
    const boxes: Box[] = [];
    for (const element of host.querySelectorAll<HTMLElement>('[data-quiet]')) {
      if (element.dataset.quiet === 'text') range.selectNodeContents(element);
      const box = (element.dataset.quiet === 'text' ? range : element).getBoundingClientRect();
      if (box.bottom < origin.top - QUIET_FADE || box.top > origin.bottom + QUIET_FADE) continue;
      boxes.push({
        left: box.left - origin.left,
        right: box.right - origin.left,
        top: box.top - origin.top,
        bottom: box.bottom - origin.top
      });
    }
    return boxes;
  }

  function clearance(boxes: Box[], x: number, y: number) {
    let nearest = Infinity;
    for (const { left, right, top, bottom } of boxes) {
      const dx = Math.max(left - x, 0, x - right);
      const dy = Math.max(top - y, 0, y - bottom);
      nearest = Math.min(nearest, Math.hypot(dx, dy));
    }
    return smoothstep((nearest - 10) / QUIET_FADE);
  }

  return {
    still: 6,
    animated: true,
    followsScroll: true,
    resize() {
      if (!grid.resize()) return false;
      chars = new Array(grid.cols * grid.rows).fill(' ');
      keys = new Int8Array(chars.length);
      return true;
    },
    frame(time, delta) {
      pointer.presence += ((pointer.isOver ? 1 : 0) - pointer.presence) * ease(0.1, delta);
      const origin = scene.canvas.getBoundingClientRect();
      const hostBox = host.getBoundingClientRect();
      const boxes = quietBoxes(origin);
      const pointerX = pointer.x - origin.left;
      const pointerY = pointer.y - origin.top;
      keys.fill(-1);

      for (let row = 0; row < grid.rows; row += ROW_STEP) {
        const y = (row + 0.5) * grid.cellHeight;
        const depth = y + origin.top - hostBox.top;
        const edge = smoothstep((depth - 50) / 130) * smoothstep((hostBox.height - depth) / 90);
        if (edge <= 0) continue;
        // Every other line is shifted, so the strokes do not line up as a table.
        for (let col = (row / ROW_STEP) % 2 ? COL_STEP / 2 : 0; col < grid.cols; col += COL_STEP) {
          const x = (col + 0.5) * grid.cellWidth;
          let angle =
            1.5 * Math.sin(x * 0.0031 + y * 0.0012 + time * 0.11) +
            1.2 * Math.sin(y * 0.0043 - x * 0.0017 - time * 0.08);
          const swell = Math.sin(x * 0.0052 - y * 0.0061 + time * 0.23) + Math.sin(y * 0.0083 + time * 0.17);
          let strength = 0.45 + 0.27 * swell;

          const dx = x - pointerX;
          const dy = y - pointerY;
          const pull = pointer.presence * smoothstep(1 - Math.hypot(dx, dy) / REACH);
          if (pull > 0) {
            // Blend as vectors towards the tangent, so the strokes turn the short way round.
            const tangent = Math.atan2(dx, -dy);
            angle = Math.atan2(
              Math.sin(angle) * (1 - pull) + Math.sin(tangent) * pull,
              Math.cos(angle) * (1 - pull) + Math.cos(tangent) * pull
            );
            strength += pull * 0.7;
          }

          strength *= edge * clearance(boxes, x, y);
          if (strength < 0.1) continue;
          const cell = row * grid.cols + col;
          const eighth = Math.round(angle / (Math.PI / 4));
          chars[cell] = STROKES[((eighth % 4) + 4) % 4];
          keys[cell] = pull > 0.35 && strength > 0.3 ? 4 : clamp(Math.floor(strength * 4), 0, 3);
        }
      }
      grid.paintCells(
        colors,
        cell => keys[cell],
        cell => chars[cell]
      );
    },
    dispose() {
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerleave', onLeave);
    }
  };
};
