import { hash } from './core';

export type Point = readonly [x: number, y: number];
type Polygon = readonly Point[];

export type SolidName = 'M' | '404';

interface Solid {
  /** Half of the extrusion. */
  depth: number;
  halfWidth: number;
  /** How many pieces it breaks into. */
  pieces: number;
  /** Outlines filled with the even-odd rule, so an inner outline is a hole. */
  polygons: readonly Polygon[];
}

const FOUR: Polygon = [
  [-0.6, 1],
  [-0.2, 1],
  [-0.2, 0.1],
  [0.2, 0.1],
  [0.2, 1],
  [0.6, 1],
  [0.6, -1],
  [0.2, -1],
  [0.2, -0.3],
  [-0.6, -0.3]
];

const shift = (polygon: Polygon, by: number): Polygon => polygon.map(([x, y]) => [x + by, y] as const);

const rectangle = (halfWidth: number, halfHeight: number): Polygon => [
  [-halfWidth, -halfHeight],
  [-halfWidth, halfHeight],
  [halfWidth, halfHeight],
  [halfWidth, -halfHeight]
];

const SOLIDS: Record<SolidName, Solid> = {
  M: {
    depth: 0.36,
    halfWidth: 1,
    pieces: 16,
    polygons: [
      [
        [-1, -1],
        [-1, 1],
        [-0.52, 1],
        [0, 0.12],
        [0.52, 1],
        [1, 1],
        [1, -1],
        [0.56, -1],
        [0.56, 0.22],
        [0, -0.66],
        [-0.56, 0.22],
        [-0.56, -1]
      ]
    ]
  },
  '404': {
    depth: 0.3,
    halfWidth: 2.1,
    pieces: 26,
    polygons: [shift(FOUR, -1.5), shift(FOUR, 1.5), rectangle(0.6, 1), rectangle(0.2, 0.6)]
  }
};

function isInside(polygons: readonly Polygon[], x: number, y: number) {
  let inside = false;
  for (const polygon of polygons) {
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const [xi, yi] = polygon[i];
      const [xj, yj] = polygon[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

/** Surface samples of an extruded solid, six numbers each: position then normal. */
export function sampleSolid(name: SolidName, step: number) {
  const { depth, halfWidth, polygons } = SOLIDS[name];
  const out: number[] = [];
  for (let y = -1; y <= 1; y += step * 1.6) {
    for (let x = -halfWidth; x <= halfWidth; x += step) {
      if (isInside(polygons, x, y)) out.push(x, y, depth, 0, 0, 1, x, y, -depth, 0, 0, -1);
    }
  }
  for (const polygon of polygons) {
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const [ax, ay] = polygon[j];
      const [bx, by] = polygon[i];
      const length = Math.hypot(bx - ax, by - ay);
      let nx = (by - ay) / length;
      let ny = -(bx - ax) / length;
      if (isInside(polygons, (ax + bx) / 2 + nx * 0.01, (ay + by) / 2 + ny * 0.01)) {
        nx = -nx;
        ny = -ny;
      }
      for (let along = 0; along <= length; along += step) {
        const x = ax + ((bx - ax) * along) / length;
        const y = ay + ((by - ay) * along) / length;
        for (let z = -depth; z <= depth; z += step) out.push(x, y, z, nx, ny, 0);
      }
    }
  }
  return new Float32Array(out);
}

/** Centres of the pieces a solid breaks into. Always the same for a given solid. */
export function pieceCenters(name: SolidName): Point[] {
  const { halfWidth, pieces, polygons } = SOLIDS[name];
  const centers: Point[] = [];
  let draw = 0;
  while (centers.length < pieces) {
    // The farthest of a few random points: spread out, but still irregular.
    let best: Point | undefined;
    let bestGap = -1;
    for (let found = 0; found < 6; ) {
      draw++;
      const x = (hash(draw, 1) * 2 - 1) * halfWidth;
      const y = hash(draw, 2) * 2 - 1;
      if (!isInside(polygons, x, y)) continue;
      found++;
      const gap = Math.min(...centers.map(center => Math.hypot(center[0] - x, center[1] - y)));
      if (gap > bestGap) {
        best = [x, y];
        bestGap = gap;
      }
    }
    if (best) centers.push(best);
  }
  return centers;
}

export interface SplitSolid {
  /** The samples of the surface, followed by those of the walls between pieces. */
  points: Float32Array;
  /** The piece each sample belongs to. */
  owner: Uint8Array;
  /** The tension, from 0 to 1, that opens a crack at each sample. Infinity away from the cracks. */
  crack: Float32Array;
}

/** Splits the surface of a solid between the closest centres, and closes the pieces with inner walls. */
export function splitSolid(
  name: SolidName,
  surface: Float32Array,
  centers: readonly Point[],
  step: number
): SplitSolid {
  const { depth, halfWidth, polygons } = SOLIDS[name];
  const walls: number[] = [];
  const wallOwners: number[] = [];
  const reach = Math.hypot(halfWidth, 1);

  for (let a = 0; a < centers.length; a++) {
    for (let b = a + 1; b < centers.length; b++) {
      const [ax, ay] = centers[a];
      const [bx, by] = centers[b];
      const gap = Math.hypot(bx - ax, by - ay);
      const nx = (bx - ax) / gap;
      const ny = (by - ay) / gap;
      for (let along = -reach; along <= reach; along += step) {
        const x = (ax + bx) / 2 - ny * along;
        const y = (ay + by) / 2 + nx * along;
        const own = Math.hypot(x - ax, y - ay);
        const isShared = centers.every(
          ([cx, cy], c) => c === a || c === b || Math.hypot(x - cx, y - cy) >= own
        );
        if (!isShared || !isInside(polygons, x, y)) continue;
        for (let z = -depth; z <= depth; z += step) {
          walls.push(x, y, z, nx, ny, 0, x, y, z, -nx, -ny, 0);
          wallOwners.push(a, b);
        }
      }
    }
  }

  const surfaceCount = surface.length / 6;
  const points = new Float32Array(surface.length + walls.length);
  points.set(surface);
  points.set(walls, surface.length);
  const owner = new Uint8Array(points.length / 6);
  owner.set(wallOwners, surfaceCount);
  const crack = new Float32Array(points.length / 6).fill(Infinity);
  for (let i = 0; i < surfaceCount; i++) {
    const x = surface[i * 6];
    const y = surface[i * 6 + 1];
    let nearest = Infinity;
    let second = Infinity;
    for (let c = 0; c < centers.length; c++) {
      const distance = Math.hypot(x - centers[c][0], y - centers[c][1]);
      if (distance < nearest) {
        second = nearest;
        nearest = distance;
        owner[i] = c;
      } else if (distance < second) second = distance;
    }
    // Cracks spread from the middle to the edges.
    if (second - nearest < step * 2.2) crack[i] = (Math.hypot(x, y) / reach) * 0.95;
  }
  return { points, owner, crack };
}
