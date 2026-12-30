import { Analytics } from '@vercel/analytics/next';
import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages } from 'next-intl/server';
import { SiteHeader } from '@/components/site-header';
import { PERSON, SITE_URL } from '@/content/site';
import { LANGUAGE_TAGS, routing } from '@/i18n/routing';
import '../globals.css';

const sans = Geist({ subsets: ['latin'], variable: '--font-geist' });
// Loads on demand: preloading it would delay the first text on slow connections.
const mono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono', preload: false });

export const metadata: Metadata = {
  metadataBase: SITE_URL,
  authors: [{ name: PERSON.name, url: SITE_URL }]
};

export const viewport: Viewport = { themeColor: '#000000', colorScheme: 'dark' };

export function generateStaticParams() {
  return routing.locales.map(locale => ({ locale }));
}

/**
 * Pages check the language, not this layout: a notFound() thrown here has no
 * boundary above it, so Next.js would show its own 404 page.
 */
export default async function LocaleLayout({ children }: LayoutProps<'/[locale]'>) {
  const locale = await getLocale();
  const { contact } = await getMessages();
  return (
    <html lang={LANGUAGE_TAGS[locale]} className={`${sans.variable} ${mono.variable}`}>
      <body>
        {/* Only the contact form translates in the browser. */}
        <NextIntlClientProvider messages={{ contact }}>
          <SiteHeader />
          {children}
        </NextIntlClientProvider>
        {process.env.VERCEL && <Analytics />}
      </body>
    </html>
  );
}
