import { PERSON } from '@/content/site';
import { AsciiCanvas } from './ascii/ascii-canvas';

/** Sits on the accent colour, so its sea is drawn in black. */
export function SiteFooter() {
  return (
    <footer className="relative h-[340px] bg-accent text-black">
      <AsciiCanvas scene={{ kind: 'sea', palette: 'accent' }} className="absolute inset-0 size-full" />
      <div className="page absolute inset-x-0 bottom-0 py-6 text-[15px]">
        <span data-quiet className="inline-block">
          © {new Date().getFullYear()} {PERSON.name}
        </span>
      </div>
    </footer>
  );
}
