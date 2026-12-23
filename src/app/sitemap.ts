import type { MetadataRoute } from 'next';
import { FEATURED_SLUGS } from '@/content/projects';
import { SITE_URL } from '@/content/site';
import { getPathname } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { languageAlternates } from '@/lib/metadata';

const absolute = (path: string) => new URL(path, SITE_URL).href;

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ['/', ...FEATURED_SLUGS.map(slug => `/projects/${slug}`)];
  return pages.flatMap(href => {
    const languages = Object.fromEntries(
      Object.entries(languageAlternates(href)).map(([tag, path]) => [tag, absolute(path)])
    );
    return routing.locales.map(locale => ({
      url: absolute(getPathname({ locale, href })),
      alternates: { languages }
    }));
  });
}
