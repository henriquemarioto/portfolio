'use client';

import Image, { type StaticImageData } from 'next/image';
import { type CSSProperties, useEffect, useRef } from 'react';
import { clamp, smoothstep } from '@/lib/ascii/core';
import type { PictureKey } from '@/lib/ascii/scenes';
import { AsciiCanvas } from './ascii-canvas';

interface LensImageProps {
  src: StaticImageData;
  alt: string;
  picture: PictureKey;
  /** Where the circle rests: centre in percent of the box, radius in percent of its width. */
  rest: { x: number; y: number; radius: number };
  sizes: string;
}

const GROWTH = 1.45;
const MAX_TILT = 2.5;
/** Room around the card, in pixels, where it already leans towards the pointer. */
const MARGIN = 90;

/** A screenshot drawn in ASCII, with a circle that shows the real one and follows the pointer. */
export function LensImage({ src, alt, picture, rest, sizes }: LensImageProps) {
  // The frame never tilts, so distances measured from it stay steady.
  const frameRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const { x, y, radius } = rest;

  useEffect(() => {
    const frame = frameRef.current;
    const box = boxRef.current;
    if (!frame || !box) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const resting = { x, y, radius, tiltX: 0, tiltY: 0 };
    const current = { ...resting };
    let target = resting;
    let request = 0;

    function step() {
      if (!box) return;
      const easing = motion.matches ? 1 : 0.14;
      let remaining = 0;
      for (const key of Object.keys(current) as (keyof typeof current)[]) {
        const distance = target[key] - current[key];
        current[key] += distance * easing;
        remaining += Math.abs(distance) * (1 - easing);
      }
      box.style.setProperty('--lens-x', current.x.toFixed(2));
      box.style.setProperty('--lens-y', current.y.toFixed(2));
      box.style.setProperty('--lens-r', current.radius.toFixed(2));
      const isFlat = Math.abs(current.tiltX) + Math.abs(current.tiltY) < 0.01;
      box.style.transform = isFlat
        ? ''
        : `perspective(1400px) rotateX(${current.tiltX.toFixed(2)}deg) rotateY(${current.tiltY.toFixed(2)}deg)`;
      request = remaining > 0.02 ? requestAnimationFrame(step) : 0;
    }

    function aim(next: typeof resting) {
      if (next === target) return;
      target = next;
      if (!request) request = requestAnimationFrame(step);
    }

    let pointer: { x: number; y: number } | undefined;

    function follow() {
      if (!frame || !pointer) return aim(resting);
      const bounds = frame.getBoundingClientRect();
      const px = (pointer.x - bounds.left) / bounds.width;
      const py = (pointer.y - bounds.top) / bounds.height;
      const insideX = clamp(px, 0, 1);
      const insideY = clamp(py, 0, 1);
      const distance = Math.hypot((px - insideX) * bounds.width, (py - insideY) * bounds.height);
      // Grows from nothing at the end of the margin to full at the edge of the card.
      const pull = smoothstep(1 - distance / MARGIN);
      if (pull === 0) return aim(resting);
      const tilt = motion.matches ? 0 : MAX_TILT * 2 * pull;
      aim({
        x: x + (insideX * 100 - x) * pull,
        y: y + (insideY * 100 - y) * pull,
        radius: radius * (1 + (GROWTH - 1) * pull),
        tiltX: (0.5 - insideY) * tilt,
        tiltY: (insideX - 0.5) * tilt
      });
    }

    function onMove(event: PointerEvent) {
      pointer = { x: event.clientX, y: event.clientY };
      follow();
    }
    function onLeave() {
      pointer = undefined;
      follow();
    }
    // A finger has no hover: lifting it is leaving.
    function onUp(event: PointerEvent) {
      if (event.pointerType !== 'mouse') onLeave();
    }

    // The margin lies outside the card, so listen on the page instead of covering its neighbours.
    const page = document.documentElement;
    page.addEventListener('pointermove', onMove);
    page.addEventListener('pointerleave', onLeave);
    page.addEventListener('pointercancel', onLeave);
    page.addEventListener('pointerup', onUp);
    window.addEventListener('scroll', follow, { passive: true });
    return () => {
      cancelAnimationFrame(request);
      page.removeEventListener('pointermove', onMove);
      page.removeEventListener('pointerleave', onLeave);
      page.removeEventListener('pointercancel', onLeave);
      page.removeEventListener('pointerup', onUp);
      window.removeEventListener('scroll', follow);
    };
  }, [x, y, radius]);

  return (
    <div ref={frameRef}>
      <div
        ref={boxRef}
        className="@container relative overflow-hidden border border-line bg-black"
        style={
          {
            aspectRatio: `${src.width} / ${src.height}`,
            '--lens-x': x,
            '--lens-y': y,
            '--lens-r': radius
          } as CSSProperties
        }
      >
        <AsciiCanvas scene={{ kind: 'picture', picture }} className="absolute inset-0 size-full" />
        <Image src={src} alt={alt} fill sizes={sizes} className="lens object-cover" />
      </div>
    </div>
  );
}
