'use client';

import Link from 'next/link';
import { useLocale } from 'next-intl';
import { getPathname, usePathname } from '@/i18n/navigation';
import { LANGUAGE_TAGS, type Locale } from '@/i18n/routing';

const OPTIONS: Record<Locale, { short: string; name: string }> = {
  pt: { short: 'PT', name: 'Português' },
  en: { short: 'EN', name: 'English' }
};

export function LocaleSwitch({ label }: { label: string }) {
  const current = useLocale();
  const pathname = usePathname();
  return (
    <nav aria-label={label} className="flex gap-2.5">
      {(Object.keys(OPTIONS) as Locale[]).map(locale => (
        <Link
          key={locale}
          href={getPathname({ locale, href: pathname })}
          lang={LANGUAGE_TAGS[locale]}
          hrefLang={LANGUAGE_TAGS[locale]}
          aria-current={locale === current ? 'true' : undefined}
          className={locale === current ? 'text-white' : 'text-muted hover:text-white'}
        >
          {OPTIONS[locale].short} <span className="sr-only">{OPTIONS[locale].name}</span>
        </Link>
      ))}
    </nav>
  );
}
