import Image, { type StaticImageData } from 'next/image';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { FEATURED, type FeaturedSlug, nextFeatured } from '@/content/projects';
import { Link } from '@/i18n/navigation';
import { Backdrop } from '../ascii/backdrop';
import { WaveEdge } from '../ascii/wave-edge';
import { SiteFooter } from '../site-footer';
import { TiltImage } from '../tilt-image';

interface Picture {
  src: StaticImageData;
  alt: string;
}

interface Feature extends Picture {
  title: string;
  text: string;
}

interface CaseLayoutProps {
  slug: FeaturedSlug;
  /** Large screenshot under the title. */
  cover: Picture & { video?: string };
  /** ASCII drawing between the problem and the features. */
  figure: ReactNode;
  /** Every case shows four, in two rows of two. */
  features: readonly [Feature, Feature, Feature, Feature];
}

/** The one layout all cases share, so they stay alike. */
export function CaseLayout({ slug, cover, figure, features }: CaseLayoutProps) {
  const t = useTranslations();
  const project = FEATURED[slug];
  const next = nextFeatured(slug);
  return (
    <>
      <main id="content" tabIndex={-1} className="outline-none">
        <Backdrop tone="dark">
          <div className="page flex flex-col gap-[clamp(40px,5vw,72px)] pt-[calc(72px+clamp(48px,7vw,104px))] pb-[clamp(56px,7vw,104px)]">
            <div className="flex flex-col gap-7">
              <h1
                data-quiet="text"
                className="text-[clamp(56px,10.4vw,152px)] leading-[0.9] tracking-[-0.06em]"
              >
                {project.name}
              </h1>
              <div className="flex flex-wrap items-end justify-between gap-x-16 gap-y-6">
                <p
                  data-quiet
                  className="max-w-[34em] flex-[1_1_340px] text-[clamp(19px,1.7vw,23px)] text-soft leading-[1.42]"
                >
                  {t(`${slug}.lede`)}
                </p>
                <div data-quiet className="flex flex-wrap items-center gap-x-7 gap-y-2">
                  {project.demo && (
                    <a href={project.demo} className="text-link text-base leading-[48px]">
                      {t('projects.demo')}
                    </a>
                  )}
                  <a href={project.code} className="button bg-white text-black hover:bg-accent">
                    {t('projects.viewCode')}
                  </a>
                </div>
              </div>
            </div>
            <TiltImage {...cover} sizes="(min-width: 1360px) 1216px, 92vw" preload />
          </div>
          <div className="page flex flex-col gap-[clamp(64px,8vw,120px)] pb-[clamp(64px,8vw,120px)]">
            <Problem slug={slug} />
            <figure data-quiet className="flex flex-col gap-4">
              {figure}
              <figcaption className="max-w-[44em] text-[15px] text-muted">
                {t(`${slug}.figureCaption`)}
              </figcaption>
            </figure>
            <div className="grid gap-x-[clamp(24px,3vw,40px)] gap-y-14 lg:grid-cols-2">
              {features.map(feature => (
                <Screen key={feature.title} {...feature} />
              ))}
            </div>
          </div>
          <WaveEdge color="#fff" />
        </Backdrop>
        <Backdrop tone="light">
          <div className="page flex flex-col gap-[clamp(56px,7vw,104px)] pt-[clamp(32px,4vw,56px)] pb-[clamp(56px,7vw,104px)]">
            <Rules slug={slug} />
            <Build slug={slug} />
          </div>
          <WaveEdge color="#0384fc" />
        </Backdrop>
        <Backdrop tone="accent">
          <div className="page flex flex-col gap-3 pt-[clamp(24px,3vw,40px)] pb-6">
            <p data-quiet="text" className="text-[19px]">
              {t('projects.next')}
            </p>
            <Link
              href={`/projects/${next}`}
              data-quiet="text"
              className="text-[clamp(48px,8.4vw,124px)] font-semibold leading-[0.95] tracking-[-0.055em] decoration-[0.05em] underline-offset-[0.12em] hover:underline"
            >
              {FEATURED[next].name}
            </Link>
          </div>
        </Backdrop>
      </main>
      <SiteFooter />
    </>
  );
}

function Problem({ slug }: { slug: FeaturedSlug }) {
  const t = useTranslations(slug);
  return (
    <section className="grid grid-cols-1 gap-x-16 gap-y-5 lg:grid-cols-2">
      <h2 data-quiet="text" className="heading-block text-balance">
        {t('problemTitle')}
      </h2>
      <div data-quiet className="flex flex-col gap-[18px] text-soft">
        <p>{t('problem1')}</p>
        <p>{t('problem2')}</p>
      </div>
    </section>
  );
}

function Screen({ src, alt, title, text }: Feature) {
  return (
    <figure className="flex flex-col gap-5">
      <Image src={src} alt={alt} sizes="(min-width: 1024px) 46vw, 92vw" className="h-auto w-full" />
      <figcaption data-quiet className="flex flex-col gap-2">
        <h3 className="text-2xl leading-tight tracking-[-0.025em]">{title}</h3>
        <p className="text-soft">{text}</p>
      </figcaption>
    </figure>
  );
}

function Rules({ slug }: { slug: FeaturedSlug }) {
  const t = useTranslations(slug);
  return (
    <section className="flex flex-col gap-10">
      <h2 data-quiet="text" className="heading-section max-w-[14em] text-balance">
        {t('rulesTitle')}
      </h2>
      <ul
        data-quiet
        className="grid gap-x-[clamp(24px,3vw,40px)] text-[clamp(19px,1.6vw,22px)] font-medium leading-[1.38] tracking-[-0.012em] lg:grid-cols-2"
      >
        {(['rule1', 'rule2', 'rule3', 'rule4'] as const).map(rule => (
          <li key={rule} className="border-black border-t pt-5 pb-8">
            {t(rule)}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Build({ slug }: { slug: FeaturedSlug }) {
  const t = useTranslations();
  const note = t(`${slug}.commandsNote`);
  return (
    <section className="grid items-start gap-x-16 gap-y-8 lg:grid-cols-[1fr_1.25fr]">
      <div data-quiet className="flex flex-col gap-[18px] text-[#333]">
        <h2 className="heading-block text-black">{t(`${slug}.buildTitle`)}</h2>
        <p>{t(`${slug}.build1`)}</p>
        <p>{t(`${slug}.build2`)}</p>
      </div>
      <CodeBlock label={t('projects.commands')}>
        {t(`${slug}.commands`)}
        {note && <span className="text-muted">{`\n\n${note}`}</span>}
      </CodeBlock>
    </section>
  );
}

/** Focusable, so the keyboard can scroll long lines. */
function CodeBlock({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section
      // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable area has to be reachable by keyboard
      tabIndex={0}
      aria-label={label}
      className="min-w-0 overflow-x-auto border border-line bg-black p-6 text-white focus-visible:outline-accent"
    >
      <pre className="font-mono text-sm leading-[1.75]">{children}</pre>
    </section>
  );
}
