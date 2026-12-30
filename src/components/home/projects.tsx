import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import rabbitCanvas from '@/assets/projects/rabbitmq-flow/canvas.png';
import ticketHome from '@/assets/projects/ticket-platform/home.png';
import { FEATURED, FEATURED_SLUGS, type FeaturedSlug } from '@/content/projects';
import { Link } from '@/i18n/navigation';
import { TiltImage } from '../tilt-image';

function FeaturedRow({ slug, media }: { slug: FeaturedSlug; media: ReactNode }) {
  const t = useTranslations();
  const project = FEATURED[slug];
  const { name } = project;
  const href = `/projects/${slug}`;
  return (
    <article className="grid items-center gap-x-[clamp(32px,4.5vw,64px)] gap-y-7 lg:grid-cols-2">
      <Link href={href} data-quiet aria-label={t('projects.readCaseOf', { name })}>
        {media}
      </Link>
      <div data-quiet className="flex flex-col gap-4">
        <h3 className="heading-block">{name}</h3>
        <p className="text-[19px] text-soft leading-normal">{t(`${slug}.summary`)}</p>
        <p className="text-[15px] text-muted">{project.technologies}</p>
        <div className="flex flex-wrap gap-x-7 text-base leading-[44px]">
          <Link href={href} className="text-link">
            {t('projects.readCase')}
          </Link>
          {project.demo && (
            <a href={project.demo} aria-label={t('projects.demoOf', { name })} className="text-link">
              {t('projects.demo')}
            </a>
          )}
          <a href={project.code} aria-label={t('projects.codeOf', { name })} className="text-link">
            {t('projects.code')}
          </a>
        </div>
      </div>
    </article>
  );
}

export function Projects() {
  const t = useTranslations();
  const media: Record<FeaturedSlug, ReactNode> = {
    'rabbitmq-flow': (
      <TiltImage
        src={rabbitCanvas}
        alt={t('rabbitmq-flow.canvasAlt')}
        sizes="(min-width: 1360px) 590px, (min-width: 1024px) 45vw, 92vw"
      />
    ),
    'ticket-platform': (
      <TiltImage
        src={ticketHome}
        alt={t('ticket-platform.homeAlt')}
        sizes="(min-width: 1360px) 590px, (min-width: 1024px) 45vw, 92vw"
      />
    )
  };
  return (
    <section
      id="projects"
      aria-labelledby="projects-title"
      className="page flex flex-col gap-[clamp(56px,7vw,104px)] pt-[clamp(72px,9vw,136px)] pb-[clamp(56px,7vw,104px)]"
    >
      <h2 id="projects-title" data-quiet="text" className="heading-section mb-[clamp(-48px,-3vw,-16px)]">
        {t('projects.title')}
      </h2>
      {FEATURED_SLUGS.map(slug => (
        <FeaturedRow key={slug} slug={slug} media={media[slug]} />
      ))}
    </section>
  );
}
