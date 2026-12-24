import { defineRouting } from 'next-intl/routing';

export const routing = defineRouting({
  locales: ['pt', 'en'],
  defaultLocale: 'pt',
  // Portuguese lives at "/" and English at "/en".
  localePrefix: 'as-needed',
  // The address alone decides the language, so links always open what they show.
  localeDetection: false,
  localeCookie: false,
  // Pages already list their languages in the head, as pt-BR and en.
  alternateLinks: false
});

export type Locale = (typeof routing.locales)[number];

/** BCP 47 tags for the html lang attribute and search engines. */
export const LANGUAGE_TAGS: Record<Locale, string> = { pt: 'pt-BR', en: 'en' };
