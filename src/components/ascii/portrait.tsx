import { AsciiCanvas } from './ascii-canvas';

/** The canvas is larger than the button to leave room for characters that fly off. */
export function Portrait({ label }: { label: string }) {
  return (
    <button type="button" aria-label={label} className="relative block aspect-square w-full">
      <AsciiCanvas
        scene={{ kind: 'portrait' }}
        className="pointer-events-none absolute top-[-14%] left-[-14%] size-[128%] max-w-none"
      />
    </button>
  );
}
