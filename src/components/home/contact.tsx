import { useTranslations } from 'next-intl';
import { PERSON } from '@/content/site';
import { ContactForm } from '../contact-form';

export function Contact() {
  const t = useTranslations('contact');
  return (
    <section
      id="contact"
      aria-labelledby="contact-title"
      className="page grid gap-x-[clamp(40px,6vw,88px)] gap-y-12 py-[clamp(40px,5vw,72px)] lg:grid-cols-2"
    >
      <div data-quiet className="flex flex-col gap-6">
        <h2
          id="contact-title"
          className="text-balance text-[clamp(48px,7vw,100px)] leading-[0.95] tracking-[-0.055em]"
        >
          {t('title')}
        </h2>
        <p className="max-w-[26em] text-[19px] leading-[1.45]">{t('intro')}</p>
        <div className="flex flex-wrap gap-x-7 leading-[44px]">
          <a href={PERSON.linkedin} className="text-link">
            LinkedIn
          </a>
          <a href={PERSON.github} className="text-link">
            GitHub
          </a>
        </div>
      </div>
      <div data-quiet>
        <ContactForm />
      </div>
    </section>
  );
}
