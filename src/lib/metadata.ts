import type { Metadata } from 'next';
import shareImage from '@/assets/share.png';
import { PERSON } from '@/content/site';
import { getPathname } from '@/i18n/navigation';
import { LANGUAGE_TAGS, type Locale, routing } from '@/i18n/routing';

/** Address of the same page in every language, for search engines. */
export function languageAlternates(href: string) {
  return {
    ...Object.fromEntries(
      routing.locales.map(locale => [LANGUAGE_TAGS[locale], getPathname({ locale, href })])
    ),
    'x-default': getPathname({ locale: routing.defaultLocale, href })
  };
}

interface PageDetails {
  locale: Locale;
  href: string;
  title: string;
  description: string;
}

export function pageMetadata({ locale, href, title, description }: PageDetails): Metadata {
  const url = getPathname({ locale, href });
  return {
    title,
    description,
    alternates: { canonical: url, languages: languageAlternates(href) },
    openGraph: {
      type: 'website',
      siteName: PERSON.name,
      locale: LANGUAGE_TAGS[locale].replace('-', '_'),
      title,
      description,
      url,
      images: [{ url: shareImage.src, width: shareImage.width, height: shareImage.height, alt: PERSON.name }]
    },
    twitter: { card: 'summary_large_image' }
  };
}
