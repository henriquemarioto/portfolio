import Image, { type StaticImageData } from 'next/image';
import { useTranslations } from 'next-intl';
import canvas from '@/assets/projects/rabbitmq-flow/canvas.png';
import inspector from '@/assets/projects/rabbitmq-flow/inspector.png';
import moveMessages from '@/assets/projects/rabbitmq-flow/move-messages.png';
import { AsciiCanvas } from '../ascii/ascii-canvas';
import { LensImage } from '../ascii/lens-image';
import { Build, CaseLayout, Problem, Rules } from './parts';

const SLUG = 'rabbitmq-flow';

function Screen({ src, name }: { src: StaticImageData; name: 'inspector' | 'move' }) {
  const t = useTranslations(SLUG);
  return (
    <figure className="flex flex-col gap-5">
      <Image
        src={src}
        alt={t(`${name}Alt`)}
        sizes="(min-width: 1024px) 46vw, 92vw"
        className="h-auto w-full"
      />
      <figcaption data-quiet className="flex flex-col gap-2">
        <h3 className="text-2xl leading-tight tracking-[-0.025em]">{t(`${name}Title`)}</h3>
        <p className="text-soft">{t(`${name}Text`)}</p>
      </figcaption>
    </figure>
  );
}

export function RabbitmqFlowCase() {
  const t = useTranslations(SLUG);
  const roles = {
    producer: t('roles.producer'),
    exchange: t('roles.exchange'),
    queue: t('roles.queue'),
    consumer: t('roles.consumer'),
    deadLetterExchange: t('roles.deadLetterExchange'),
    deadLetterQueue: t('roles.deadLetterQueue')
  };
  return (
    <CaseLayout
      slug={SLUG}
      figure={
        <AsciiCanvas scene={{ kind: 'flow', roles }} label={t('figureLabel')} className="h-[430px] w-full" />
      }
      details={
        <>
          <Rules slug={SLUG} />
          <Build slug={SLUG} />
        </>
      }
    >
      <Problem slug={SLUG} />
      <LensImage
        src={canvas}
        alt={t('canvasAlt')}
        picture={SLUG}
        rest={{ x: 52, y: 46, radius: 44 }}
        sizes="(min-width: 1360px) 1216px, 92vw"
      />
      <div className="grid gap-x-[clamp(24px,3vw,40px)] gap-y-14 lg:grid-cols-2">
        <Screen src={inspector} name="inspector" />
        <Screen src={moveMessages} name="move" />
      </div>
    </CaseLayout>
  );
}
