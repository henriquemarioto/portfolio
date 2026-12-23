import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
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
        <Projects />
        <WaveEdge color="#fff" />
        <div className="overflow-x-clip bg-white text-black">
          <About />
          <Stack />
          <WaveEdge color="#0384fc" />
        </div>
        <div className="bg-accent text-black">
          <Contact />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
