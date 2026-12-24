import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { Backdrop } from '@/components/ascii/backdrop';
import { WaveEdge } from '@/components/ascii/wave-edge';
import { About } from '@/components/home/about';
import { Contact } from '@/components/home/contact';
import { Hero } from '@/components/home/hero';
import { Projects } from '@/components/home/projects';
import { Stack } from '@/components/home/stack';
import { SiteFooter } from '@/components/site-footer';
import { pageMetadata } from '@/lib/metadata';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('meta');
  return pageMetadata({
    locale: await getLocale(),
    href: '/',
    title: t('title'),
    description: t('description')
  });
}

export default function HomePage() {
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
