import { useTranslations } from 'next-intl';
import { AsciiCanvas } from '@/components/ascii/ascii-canvas';
import { SolidButton } from '@/components/ascii/solid-button';
import { Link } from '@/i18n/navigation';

export default function NotFoundPage() {
  const t = useTranslations('notFound');
  return (
    <main
      id="content"
      tabIndex={-1}
      className="relative flex min-h-svh flex-col justify-end overflow-hidden outline-none"
    >
      <title>{t('title')}</title>
      <AsciiCanvas scene={{ kind: 'sea', solid: '404' }} className="absolute inset-0 size-full" />
      <SolidButton label={t('jump')} />
      <div className="page pointer-events-none relative flex justify-center pt-28 pb-[clamp(40px,6vw,80px)]">
        <div data-quiet className="pointer-events-auto flex flex-col items-center gap-4 text-center">
          <h1 className="text-[clamp(36px,4.4vw,60px)] leading-none tracking-[-0.045em]">{t('title')}</h1>
          <p className="text-[19px] text-soft">{t('text')}</p>
          <Link href="/" className="button mt-2 bg-white text-black hover:bg-accent">
            {t('back')}
          </Link>
        </div>
      </div>
    </main>
  );
}
