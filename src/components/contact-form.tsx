'use client';

import { useTranslations } from 'next-intl';
import { type HTMLInputTypeAttribute, useActionState, useEffect, useRef, useState } from 'react';
import { type ContactState, type FieldName, sendContact } from '@/app/actions/contact';
import { PERSON } from '@/content/site';

const INITIAL: ContactState = { status: 'idle' };
const CONTROL = 'w-full border-0 border-black border-b-2 bg-transparent py-2 text-[19px] text-black';

export function ContactForm() {
  // A new key gives a clean form after a message is sent.
  const [round, setRound] = useState(0);
  return <Form key={round} isRestarted={round > 0} onRestart={() => setRound(round + 1)} />;
}

function Form({ isRestarted, onRestart }: { isRestarted: boolean; onRestart: () => void }) {
  const t = useTranslations('contact');
  const [state, submit, isPending] = useActionState(sendContact, INITIAL);
  const formRef = useRef<HTMLFormElement>(null);
  const sentRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (state.status === 'sent') sentRef.current?.focus();
    if (state.status === 'invalid')
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [state]);

  useEffect(() => {
    if (isRestarted) formRef.current?.querySelector<HTMLElement>('[name="name"]')?.focus();
  }, [isRestarted]);

  if (state.status === 'sent') {
    return (
      <div className="flex flex-col items-start gap-4 border-black border-t-2 pt-6">
        <h3 ref={sentRef} tabIndex={-1} className="text-[34px] leading-[1.1] tracking-[-0.03em] outline-none">
          {t('sentTitle')}
        </h3>
        <p>{t('sentText')}</p>
        <button type="button" onClick={onRestart} className="text-link min-h-11">
          {t('again')}
        </button>
      </div>
    );
  }

  function field(name: FieldName, type: HTMLInputTypeAttribute | 'textarea', autoComplete?: string) {
    const code = state.errors?.[name];
    const shared = {
      id: name,
      name,
      defaultValue: state.values?.[name],
      required: name !== 'phone',
      'aria-invalid': code ? true : undefined,
      'aria-describedby': code ? `${name}-error` : undefined
    };
    return (
      <div className="flex flex-col gap-1">
        <label htmlFor={name} className="font-medium text-[15px]">
          {t(name)}
        </label>
        {type === 'textarea' ? (
          <textarea {...shared} rows={4} className={`${CONTROL} resize-y`} />
        ) : (
          <input {...shared} type={type} autoComplete={autoComplete} className={CONTROL} />
        )}
        <span id={`${name}-error`} className="min-h-[23px] font-medium text-[15px]">
          {code && t(`errors.${code}`)}
        </span>
      </div>
    );
  }

  return (
    <form ref={formRef} action={submit} noValidate className="flex flex-col gap-[26px]">
      {field('name', 'text', 'name')}
      <div className="grid gap-x-8 gap-y-[26px] sm:grid-cols-2">
        {field('email', 'email', 'email')}
        {field('phone', 'tel', 'tel')}
      </div>
      {field('message', 'textarea')}
      <div aria-hidden="true" className="absolute left-[-9999px]">
        <label htmlFor="trap">{t('trap')}</label>
        <input id="trap" name="trap" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <button
          type="submit"
          disabled={isPending}
          className="button bg-black px-7 text-white enabled:hover:bg-white enabled:hover:text-black"
        >
          {isPending ? t('sending') : t('send')}
        </button>
        <p role="alert" className="flex-1 basis-64 font-medium text-[15px]">
          {state.status === 'limited' && t('errors.limited')}
          {state.status === 'failed' &&
            t.rich('errors.failed', {
              link: chunks => (
                <a href={PERSON.linkedin} className="text-link">
                  {chunks}
                </a>
              )
            })}
        </p>
      </div>
    </form>
  );
}
