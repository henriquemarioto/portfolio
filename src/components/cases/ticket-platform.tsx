import { useTranslations } from 'next-intl';
import { AsciiCanvas } from '../ascii/ascii-canvas';
import { Build, CaseLayout, CodeBlock, Problem, Rules } from './parts';

const SLUG = 'ticket-platform';

const HOLD_CONDITION = `WHERE id = :id
  AND (
    status = 'AVAILABLE'
    OR (status = 'RESERVED' AND reservedUntil < NOW())
  )`;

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
      details={
        <>
          <Rules slug={SLUG} />
          <Build slug={SLUG} />
        </>
      }
    >
      <Problem slug={SLUG}>
        <CodeBlock label={t('queryLabel')}>{HOLD_CONDITION}</CodeBlock>
      </Problem>
    </CaseLayout>
  );
}
