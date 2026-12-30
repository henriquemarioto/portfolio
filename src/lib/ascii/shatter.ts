import { clamp, ease, smoothstep } from './core';
import type { Point } from './solids';

/** Quick clicks needed to break a solid. */
const CLICKS_TO_BREAK = 7;
/** The click that opens the first cracks. */
const FIRST_CRACK = 3;
/** Longest pause between clicks, in seconds, before the cracks close again. */
const PATIENCE = 1.5;

/** Height of the water, in units of the solid. */
export const WATER_LEVEL = -0.84;
/** Height at which a piece is out of sight below the water. */
const SUNK = -1.9;
const GRAVITY = 5.2;
/** Seconds of empty sea before the pieces come back. */
const EMPTY = 0.7;
/** Seconds between the first piece leaving the water and the last. */
const STAGGER = 1.7;
/** Seconds a piece takes to reach its place. */
const RISE = 1.1;

export interface Shard {
  readonly centerX: number;
  readonly centerY: number;
  /** Offset from its place in the solid. */
  x: number;
  y: number;
  z: number;
  /** Rotation around its centre, row by row. */
  readonly matrix: Float32Array;
  speedX: number;
  speedY: number;
  speedZ: number;
  axis: readonly [number, number, number];
  angle: number;
  turnSpeed: number;
  /** Where it starts to rise from. */
  from: { x: number; y: number; z: number; angle: number };
  /** Seconds after the first piece that this one starts to rise. */
  delay: number;
}

interface Events {
  /** A piece went through the surface of the water, in either direction. */
  onCross(shard: Shard, isFalling: boolean): void;
  /** All the pieces are out of sight and about to come back. */
  onReturn(): void;
  /** The last piece is back in place. */
  onWhole(): void;
}

type Phase = 'whole' | 'leaping' | 'falling' | 'rising';

const between = (min: number, max: number) => min + Math.random() * (max - min);

/** Goes a little past 1 and comes back. */
const overshoot = (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

function rotate({ matrix, axis: [x, y, z], angle }: Shard) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const rest = 1 - cos;
  matrix[0] = cos + x * x * rest;
  matrix[1] = x * y * rest - z * sin;
  matrix[2] = x * z * rest + y * sin;
  matrix[3] = y * x * rest + z * sin;
  matrix[4] = cos + y * y * rest;
  matrix[5] = y * z * rest - x * sin;
  matrix[6] = z * x * rest - y * sin;
  matrix[7] = z * y * rest + x * sin;
  matrix[8] = cos + z * z * rest;
}

/** Cracks a solid while it is clicked quickly, breaks it into pieces and puts it back together. */
export class Shatter {
  readonly shards: readonly Shard[];
  /** How far the cracks have spread, from 0 to 1. */
  tension = 0;
  private phase: Phase = 'whole';
  private clicks = 0;
  private lastClick = -Infinity;
  /** Seconds since the pieces were all under water, then since they started to rise. */
  private elapsed = 0;

  constructor(
    centers: readonly Point[],
    private readonly events: Events
  ) {
    this.shards = centers.map(([centerX, centerY]) => ({
      centerX,
      centerY,
      x: 0,
      y: 0,
      z: 0,
      matrix: new Float32Array(9),
      speedX: 0,
      speedY: 0,
      speedZ: 0,
      axis: [0, 1, 0],
      angle: 0,
      turnSpeed: 0,
      from: { x: 0, y: 0, z: 0, angle: 0 },
      delay: 0
    }));
    // The solid is rebuilt from the bottom up.
    [...this.shards]
      .sort((a, b) => a.centerY - b.centerY)
      .forEach((shard, order) => {
        shard.delay = (order / (this.shards.length - 1)) * STAGGER;
      });
  }

  /** The last click was enough: the solid breaks at the top of this jump. */
  get isLeaping() {
    return this.phase === 'leaping';
  }

  /** Flying pieces show clean faces, which tells them apart from their blue insides. */
  get hasCracks() {
    return this.tension > 0 && this.phase !== 'falling';
  }

  get isBroken() {
    return this.phase === 'falling' || this.phase === 'rising';
  }

  /** Counts a click. Returns false when the solid is too broken to react to it. */
  hit(time: number) {
    if (this.phase !== 'whole') return false;
    this.clicks = time - this.lastClick > PATIENCE ? 1 : this.clicks + 1;
    this.lastClick = time;
    if (this.clicks >= CLICKS_TO_BREAK) this.phase = 'leaping';
    return true;
  }

  /** Throws the pieces out, starting at the height and the turn the solid has reached. */
  breakApart(height: number, yaw: number) {
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    this.phase = 'falling';
    this.clicks = 0;
    this.elapsed = 0;
    for (const shard of this.shards) {
      const tilt = between(-1, 1);
      const heading = between(0, Math.PI * 2);
      const flat = Math.sqrt(1 - tilt * tilt);
      shard.axis = [flat * Math.cos(heading), tilt, flat * Math.sin(heading)];
      shard.angle = 0;
      shard.turnSpeed = between(2.5, 6);
      shard.x = shard.z = 0;
      shard.y = height;
      // Pieces spread across the screen whichever way the solid faces, and never fly into the camera.
      const scatter = 0.6 + Math.abs(shard.centerX * sin) * 0.8;
      const across = shard.centerX * cos * 1.2 + between(-scatter, scatter);
      const towards = shard.centerX * sin * 0.8 + between(-0.6, 0.6);
      shard.speedX = across * cos - towards * sin;
      shard.speedZ = across * sin + towards * cos;
      shard.speedY = 1.2 + shard.centerY * 0.9 + between(-0.5, 0.6);
      rotate(shard);
    }
  }

  step(time: number, delta: number) {
    if (this.phase === 'whole' && time - this.lastClick > PATIENCE) this.clicks = 0;
    const isWhole = this.phase === 'whole';
    const spread = (this.clicks - FIRST_CRACK + 1) / (CLICKS_TO_BREAK - FIRST_CRACK + 1);
    const target = isWhole ? clamp(spread, 0, 1) : 1;
    this.tension += (target - this.tension) * ease(target > this.tension ? 0.4 : 0.12, delta);
    if (this.tension < 0.01) this.tension = 0;
    if (this.phase === 'falling') this.fall(delta);
    else if (this.phase === 'rising') this.rise(delta);
  }

  /** Puts everything back in place at once. */
  reset() {
    this.phase = 'whole';
    this.clicks = 0;
    this.tension = 0;
  }

  private fall(delta: number) {
    let isEmpty = true;
    for (const shard of this.shards) {
      const before = shard.centerY + shard.y;
      if (before <= SUNK) continue;
      isEmpty = false;
      if (before < WATER_LEVEL) {
        // The water brakes it, then it sinks at a steady pace.
        shard.speedY += (-0.9 - shard.speedY) * (1 - Math.exp(-6 * delta));
        const drag = Math.exp(-4 * delta);
        shard.speedX *= drag;
        shard.speedZ *= drag;
        shard.turnSpeed *= drag;
      } else {
        shard.speedY -= GRAVITY * delta;
      }
      shard.x += shard.speedX * delta;
      shard.y += shard.speedY * delta;
      shard.z += shard.speedZ * delta;
      shard.angle += shard.turnSpeed * delta;
      rotate(shard);
      if (before >= WATER_LEVEL && shard.centerY + shard.y < WATER_LEVEL) this.events.onCross(shard, true);
    }
    if (!isEmpty) return;
    this.elapsed += delta;
    if (this.elapsed < EMPTY) return;
    this.phase = 'rising';
    this.elapsed = 0;
    this.events.onReturn();
    for (const shard of this.shards) {
      shard.from = {
        x: shard.centerX * 0.5 + between(-0.5, 0.5),
        y: SUNK - shard.centerY,
        z: between(-0.8, 0.8),
        angle: between(2.5, 5)
      };
    }
  }

  private rise(delta: number) {
    this.elapsed += delta;
    let isWhole = true;
    for (const shard of this.shards) {
      const progress = clamp((this.elapsed - shard.delay) / RISE, 0, 1);
      if (progress < 1) isWhole = false;
      const before = shard.centerY + shard.y;
      const left = 1 - smoothstep(progress);
      shard.x = shard.from.x * left;
      shard.y = shard.from.y * (1 - overshoot(progress));
      shard.z = shard.from.z * left;
      shard.angle = shard.from.angle * left;
      rotate(shard);
      if (before < WATER_LEVEL && shard.centerY + shard.y >= WATER_LEVEL) this.events.onCross(shard, false);
    }
    if (!isWhole) return;
    this.phase = 'whole';
    this.events.onWhole();
  }
}
