import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Backdrop } from '@/components/ascii/backdrop';
import { WaveEdge } from '@/components/ascii/wave-edge';
import { About } from '@/components/home/about';
import { Contact } from '@/components/home/contact';
import { Hero } from '@/components/home/hero';
import { Projects } from '@/components/home/projects';
import { Stack } from '@/components/home/stack';
import { SiteFooter } from '@/components/site-footer';
import { routing } from '@/i18n/routing';
import { pageMetadata } from '@/lib/metadata';

export async function generateMetadata({ params }: PageProps<'/[locale]'>): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations('meta');
  return pageMetadata({
    locale,
    href: '/',
    title: t('title'),
    description: t('description')
  });
}

export default async function HomePage({ params }: PageProps<'/[locale]'>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  return (
    <>
      <main id="content" tabIndex={-1} className="outline-none">
        <Hero />
        <Backdrop tone="dark">
          <Projects />
          <WaveEdge color="#fff" />
        </Backdrop>
        <Backdrop tone="light">
          <About />
          <Stack />
          <WaveEdge color="#0384fc" />
        </Backdrop>
        <Backdrop tone="accent">
          <Contact />
        </Backdrop>
      </main>
      <SiteFooter />
    </>
  );
}
