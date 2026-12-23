import { useTranslations } from 'next-intl';
import { PERSON } from '@/content/site';
import { AsciiCanvas } from '../ascii/ascii-canvas';
import { SolidButton } from '../ascii/solid-button';

export function Hero() {
  const t = useTranslations('hero');
  return (
    <div className="relative flex min-h-[clamp(840px,62vw,900px)] flex-col justify-end">
      <AsciiCanvas scene={{ kind: 'sea', solid: 'M' }} className="absolute inset-0 size-full" />
      <SolidButton label={t('jump')} />
      <div className="page pointer-events-none relative pb-[clamp(40px,6vw,88px)]">
        <div data-quiet className="pointer-events-auto flex max-w-[640px] flex-col items-start gap-6">
          <h1 className="-ml-[0.05em] text-[clamp(76px,11.4vw,162px)] leading-[0.88] tracking-[-0.06em]">
            <span className="block">Paulo </span>
            <span className="block">Marioto</span>
          </h1>
          <p className="max-w-[30em] text-[clamp(18px,1.5vw,21px)] text-soft leading-[1.45]">
            {t.rich('intro', { nowrap: chunks => <span className="whitespace-nowrap">{chunks}</span> })}
          </p>
          <div className="flex flex-wrap items-center gap-x-7 gap-y-2 text-base leading-[48px]">
            <a href="#projects" className="button bg-white text-black hover:bg-accent">
              {t('cta')}
            </a>
            <a href={PERSON.github} className="text-link">
              GitHub
            </a>
            <a href={PERSON.linkedin} className="text-link">
              LinkedIn
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
