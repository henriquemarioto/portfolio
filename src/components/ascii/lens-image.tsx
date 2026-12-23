'use client';

import Image, { type StaticImageData } from 'next/image';
import { type CSSProperties, useEffect, useRef } from 'react';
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

/** A screenshot drawn in ASCII, with a circle that shows the real one and follows the pointer. */
export function LensImage({ src, alt, picture, rest, sizes }: LensImageProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const { x, y, radius } = rest;

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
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
      target = next;
      if (!request) request = requestAnimationFrame(step);
    }

    function onMove(event: PointerEvent) {
      if (!box) return;
      const bounds = box.getBoundingClientRect();
      const px = (event.clientX - bounds.left) / bounds.width;
      const py = (event.clientY - bounds.top) / bounds.height;
      const tilt = motion.matches ? 0 : MAX_TILT * 2;
      aim({
        x: px * 100,
        y: py * 100,
        radius: radius * GROWTH,
        tiltX: (0.5 - py) * tilt,
        tiltY: (px - 0.5) * tilt
      });
    }
    const onLeave = () => aim(resting);

    box.addEventListener('pointermove', onMove);
    box.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(request);
      box.removeEventListener('pointermove', onMove);
      box.removeEventListener('pointerleave', onLeave);
    };
  }, [x, y, radius]);

  return (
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
  );
}
