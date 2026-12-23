import { useTranslations } from 'next-intl';
import { Portrait } from '../ascii/portrait';

export function About() {
  const t = useTranslations('about');
  return (
    <section
      id="about"
      aria-labelledby="about-title"
      className="page grid items-center gap-x-[clamp(40px,6vw,88px)] gap-y-12 pt-[clamp(40px,5vw,72px)] pb-[clamp(64px,8vw,120px)] lg:grid-cols-2"
    >
      <figure data-quiet className="flex flex-col gap-3">
        <Portrait label={t('portrait')} />
        <figcaption className="text-[#666] text-sm">{t('credit')}</figcaption>
      </figure>
      <div data-quiet className="flex flex-col gap-6">
        <h2 id="about-title" className="heading-section">
          {t('title')}
        </h2>
        <p className="font-medium text-[clamp(22px,2.1vw,29px)] leading-[1.32] tracking-[-0.02em]">
          {t('lead')}
        </p>
        <p className="max-w-[36em] text-[#333]">{t('focus')}</p>
        <p className="max-w-[36em] text-[#333]">{t('personal')}</p>
      </div>
    </section>
  );
}
