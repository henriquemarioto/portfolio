import { AsciiCanvas } from './ascii-canvas';

/** Divider whose waves become the background of the section below. */
export function WaveEdge({ color }: { color: string }) {
  return <AsciiCanvas scene={{ kind: 'edge', color }} className="block h-[190px] w-full" />;
}
