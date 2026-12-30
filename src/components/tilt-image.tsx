'use client';

import Image, { type StaticImageData } from 'next/image';
import { useEffect, useRef } from 'react';
import { clamp, smoothstep } from '@/lib/ascii/core';

interface TiltImageProps {
  src: StaticImageData;
  alt: string;
  sizes: string;
  /** For an image in view as soon as the page opens. */
  preload?: boolean;
  /** Silent recording that loops over the image, for whoever has not asked for less motion. */
  video?: string;
}

const RESTING = { tiltX: 0, tiltY: 0, zoom: 0 };
/** How far the card leans at its edges, in degrees. */
const MAX_TILT = 10;
/** Viewing distance, in card widths, so that small and large cards lean alike. */
const DEPTH = 1.8;
/** How much the card grows under the pointer, in percent. */
const MAX_ZOOM = 4;
/** Room around the card, in pixels, that counts as the card itself. It covers what the zoom adds. */
const REACH = 32;
/** Room beyond the reach, in pixels, where the effect fades out. */
const FADE = 64;

/** A screenshot on a card that grows and leans towards the pointer. */
export function TiltImage({ src, alt, sizes, preload, video }: TiltImageProps) {
  // The frame never tilts, so distances measured from it stay steady.
  const frameRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const frame = frameRef.current;
    const box = boxRef.current;
    if (!frame || !box) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const current = { ...RESTING };
    let target = RESTING;
    let request = 0;

    function step() {
      if (!frame || !box) return;
      const easing = motion.matches ? 1 : 0.14;
      let remaining = 0;
      for (const key of Object.keys(current) as (keyof typeof current)[]) {
        const distance = target[key] - current[key];
        current[key] += distance * easing;
        remaining += Math.abs(distance) * (1 - easing);
      }
      const isFlat = Math.abs(current.tiltX) + Math.abs(current.tiltY) + current.zoom < 0.01;
      box.style.transform = isFlat
        ? ''
        : `perspective(${Math.round(frame.offsetWidth * DEPTH)}px) rotateX(${current.tiltX.toFixed(2)}deg) rotateY(${current.tiltY.toFixed(2)}deg) scale(${(1 + current.zoom / 100).toFixed(4)})`;
      request = remaining > 0.005 ? requestAnimationFrame(step) : 0;
    }

    function aim(next: typeof RESTING) {
      if (next === target) return;
      target = next;
      if (!request) request = requestAnimationFrame(step);
    }

    let pointer: { x: number; y: number } | undefined;

    function follow() {
      if (!frame || !pointer) return aim(RESTING);
      const bounds = frame.getBoundingClientRect();
      const px = (pointer.x - bounds.left) / bounds.width;
      const py = (pointer.y - bounds.top) / bounds.height;
      const insideX = clamp(px, 0, 1);
      const insideY = clamp(py, 0, 1);
      const distance = Math.hypot((px - insideX) * bounds.width, (py - insideY) * bounds.height);
      // Full on the card and within its reach, then down to nothing at the end of the fade.
      const pull = smoothstep(1 - (distance - REACH) / FADE);
      if (pull === 0) return aim(RESTING);
      const tilt = motion.matches ? 0 : MAX_TILT * 2 * pull;
      aim({
        tiltX: (0.5 - insideY) * tilt,
        tiltY: (insideX - 0.5) * tilt,
        zoom: motion.matches ? 0 : MAX_ZOOM * pull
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

    // The reach lies outside the card, so listen on the page instead of covering its neighbours.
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
  }, []);

  useEffect(() => {
    const player = videoRef.current;
    if (!player) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let isOnScreen = false;
    function update() {
      // A browser that refuses to play leaves the image showing.
      if (isOnScreen && !motion.matches) player?.play().catch(() => {});
      else player?.pause();
    }
    const observer = new IntersectionObserver(([entry]) => {
      isOnScreen = entry.isIntersecting;
      update();
    });
    observer.observe(player);
    motion.addEventListener('change', update);
    return () => {
      observer.disconnect();
      motion.removeEventListener('change', update);
    };
  }, []);

  return (
    <div ref={frameRef}>
      <div ref={boxRef} className="relative border border-line">
        <Image src={src} alt={alt} sizes={sizes} preload={preload} className="h-auto w-full" />
        {video && (
          // See-through until its first frame, so the image shows while it loads.
          <video
            ref={videoRef}
            src={video}
            muted
            loop
            playsInline
            preload="none"
            aria-hidden="true"
            tabIndex={-1}
            className="absolute inset-0 size-full object-cover motion-reduce:hidden"
          />
        )}
      </div>
    </div>
  );
}
