'use client';

import { useEffect, useRef } from 'react';
import { mountScene } from '@/lib/ascii/runtime';
import { createScene, type SceneSpec } from '@/lib/ascii/scenes';

interface AsciiCanvasProps {
  scene: SceneSpec;
  className?: string;
  /** Text alternative. Leave out when the drawing is decoration. */
  label?: string;
}

export function AsciiCanvas({ scene, className = '', label }: AsciiCanvasProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  // A server component sends a new object on every render, so compare by value.
  const spec = JSON.stringify(scene);

  useEffect(() => {
    if (!ref.current) return;
    return mountScene(ref.current, context => createScene(JSON.parse(spec), context));
  }, [spec]);

  return (
    <canvas
      ref={ref}
      data-ascii={scene.kind}
      className={`font-mono ${className}`}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    />
  );
}
