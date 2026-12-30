import { useTranslations } from 'next-intl';
import gate from '@/assets/projects/ticket-platform/gate.png';
import home from '@/assets/projects/ticket-platform/home.png';
import seats from '@/assets/projects/ticket-platform/seats.png';
import ticket from '@/assets/projects/ticket-platform/ticket.png';
import valid from '@/assets/projects/ticket-platform/valid.png';
import { AsciiCanvas } from '../ascii/ascii-canvas';
import { CaseLayout } from './parts';

const SLUG = 'ticket-platform';

export function TicketPlatformCase() {
  const t = useTranslations(SLUG);
  return (
    <CaseLayout
      slug={SLUG}
      figure={
        <AsciiCanvas
          scene={{ kind: 'seats', stage: t('stage') }}
          label={t('figureLabel')}
          className="h-[clamp(260px,64vw,430px)] w-full"
        />
      }
      cover={{ src: home, alt: t('homeAlt') }}
      features={[
        { src: seats, alt: t('seatsAlt'), title: t('seatsTitle'), text: t('seatsText') },
        { src: ticket, alt: t('ticketAlt'), title: t('ticketTitle'), text: t('ticketText') },
        { src: gate, alt: t('gateAlt'), title: t('gateTitle'), text: t('gateText') },
        { src: valid, alt: t('validAlt'), title: t('validTitle'), text: t('validText') }
      ]}
    />
  );
}
