import type { ReactNode } from 'react';
import type { Tone } from '@/lib/ascii/scenes/current';
import { AsciiCanvas } from './ascii-canvas';

const GROUNDS: Record<Tone, string> = {
  dark: 'bg-black',
  light: 'bg-white text-black',
  accent: 'bg-accent text-black'
};

/**
 * A band of the page with a quiet ASCII current behind it. The current stays clear of elements with
 * data-quiet. Use data-quiet="text" on text that is much shorter than its box.
 */
export function Backdrop({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <div data-backdrop className={`relative isolate overflow-x-clip ${GROUNDS[tone]}`}>
      {/* One screen tall and sticky: a canvas as tall as the band would take too much memory. */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <AsciiCanvas
          scene={{ kind: 'current', tone }}
          className="sticky top-0 block h-svh max-h-full w-full"
        />
      </div>
      {children}
    </div>
  );
}
