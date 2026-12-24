import { useTranslations } from 'next-intl';
import { SECTIONS } from '@/content/site';
import { Link } from '@/i18n/navigation';
import { LocaleSwitch } from './locale-switch';

/** Lies over the top of the page, so the first section of every page leaves room for it. */
export function SiteHeader() {
  const t = useTranslations('nav');
  return (
    <header className="page absolute inset-x-0 top-0 z-10 flex flex-wrap items-center justify-between gap-x-8 py-3.5">
      <a
        href="#content"
        className="button absolute top-2 left-5 z-20 -translate-y-24 bg-white text-black focus:translate-y-0"
      >
        {t('skip')}
      </a>
      <Link href="/" className="font-medium font-mono leading-[44px]">
        {'<M />'} <span className="sr-only">{t('home')}</span>
      </Link>
      <div className="flex flex-wrap items-center gap-x-[clamp(16px,2.4vw,32px)] text-[15px] leading-[44px]">
        <nav aria-label={t('label')} className="flex flex-wrap gap-x-[inherit]">
          {SECTIONS.map(section => (
            <Link
              key={section}
              href={{ pathname: '/', hash: section }}
              className="underline-offset-5 hover:underline"
            >
              {t(section)}
            </Link>
          ))}
        </nav>
        <LocaleSwitch label={t('language')} />
      </div>
    </header>
  );
}
