import { useTranslations } from 'next-intl';
import { STACK } from '@/content/stack';

export function Stack() {
  const t = useTranslations('stack');
  return (
    <section
      id="stack"
      aria-labelledby="stack-title"
      className="page flex scroll-mt-10 flex-col gap-8 pb-[clamp(56px,7vw,104px)]"
    >
      <h2 id="stack-title" data-quiet="text" className="heading-section">
        {t('title')}
      </h2>
      <dl data-quiet className="border-soft border-b">
        {STACK.map(({ id, items }) => (
          <div
            key={id}
            className="grid items-baseline gap-x-8 gap-y-1 border-soft border-t py-5 lg:grid-cols-[1fr_2.75fr]"
          >
            <dt className="text-[#595959]">{t(id)}</dt>
            <dd className="font-medium text-[clamp(21px,2.2vw,31px)] leading-tight tracking-[-0.025em]">
              {id === 'testing' ? `${items}, ${t('testingKinds')}` : items}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
