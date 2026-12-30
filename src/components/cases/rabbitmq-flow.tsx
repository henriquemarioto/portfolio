import { useTranslations } from 'next-intl';
import canvas from '@/assets/projects/rabbitmq-flow/canvas.png';
import inspector from '@/assets/projects/rabbitmq-flow/inspector.png';
import messageBrowser from '@/assets/projects/rabbitmq-flow/message-browser.png';
import moveMessages from '@/assets/projects/rabbitmq-flow/move-messages.png';
import routingTester from '@/assets/projects/rabbitmq-flow/routing-tester.png';
import { AsciiCanvas } from '../ascii/ascii-canvas';
import { CaseLayout } from './parts';

const SLUG = 'rabbitmq-flow';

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
      cover={{ src: canvas, alt: t('canvasAlt'), video: '/projects/rabbitmq-flow.mp4' }}
      features={[
        { src: routingTester, alt: t('routingAlt'), title: t('routingTitle'), text: t('routingText') },
        { src: inspector, alt: t('inspectorAlt'), title: t('inspectorTitle'), text: t('inspectorText') },
        { src: messageBrowser, alt: t('browserAlt'), title: t('browserTitle'), text: t('browserText') },
        { src: moveMessages, alt: t('moveAlt'), title: t('moveTitle'), text: t('moveText') }
      ]}
    />
  );
}
