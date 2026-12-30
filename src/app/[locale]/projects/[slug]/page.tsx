import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { RabbitmqFlowCase } from '@/components/cases/rabbitmq-flow';
import { TicketPlatformCase } from '@/components/cases/ticket-platform';
import { FEATURED, FEATURED_SLUGS, type FeaturedSlug, isFeaturedSlug } from '@/content/projects';
import { PERSON } from '@/content/site';
import { routing } from '@/i18n/routing';
import { pageMetadata } from '@/lib/metadata';

const CASES: Record<FeaturedSlug, () => React.ReactNode> = {
  'rabbitmq-flow': RabbitmqFlowCase,
  'ticket-platform': TicketPlatformCase
};

export function generateStaticParams() {
  return FEATURED_SLUGS.map(slug => ({ slug }));
}

export async function generateMetadata({
  params
}: PageProps<'/[locale]/projects/[slug]'>): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale) || !isFeaturedSlug(slug)) return {};
  const t = await getTranslations(slug);
  return pageMetadata({
    locale,
    href: `/projects/${slug}`,
    title: `${FEATURED[slug].name}, ${PERSON.name}`,
    description: t('summary')
  });
}

export default async function ProjectPage({ params }: PageProps<'/[locale]/projects/[slug]'>) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale) || !isFeaturedSlug(slug)) notFound();
  const Case = CASES[slug];
  return <Case />;
}
