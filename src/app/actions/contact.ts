'use server';

import { headers } from 'next/headers';
import { Resend } from 'resend';
import { z } from 'zod';
import { isRateLimited } from '@/lib/rate-limit';

const schema = z.object({
  // Goes into the subject, so it stays on one line.
  name: z
    .string()
    .transform(value => value.replace(/\s+/g, ' ').trim())
    .pipe(z.string().min(1, 'name').max(100, 'tooLong')),
  email: z.string().trim().max(254, 'tooLong').pipe(z.email('email')),
  phone: z.string().trim().max(40, 'tooLong'),
  message: z.string().trim().min(1, 'message').max(5000, 'tooLong')
});

export type FieldName = keyof z.infer<typeof schema>;
type ErrorCode = 'name' | 'email' | 'message' | 'tooLong';

export interface ContactState {
  status: 'idle' | 'invalid' | 'limited' | 'failed' | 'sent';
  errors?: Partial<Record<FieldName, ErrorCode>>;
  /** What the visitor typed, so nothing is lost when the form comes back. */
  values?: Record<FieldName, string>;
}

const FIELDS = Object.keys(schema.shape) as FieldName[];

function readValues(form: FormData) {
  return Object.fromEntries(
    FIELDS.map(field => {
      const value = form.get(field);
      return [field, typeof value === 'string' ? value : ''];
    })
  ) as Record<FieldName, string>;
}

async function deliver({ name, email, phone, message }: z.infer<typeof schema>) {
  const { RESEND_API_KEY, CONTACT_TO_EMAIL, CONTACT_FROM_EMAIL } = process.env;
  if (!RESEND_API_KEY || !CONTACT_TO_EMAIL || !CONTACT_FROM_EMAIL) {
    console.error('Contact form: RESEND_API_KEY, CONTACT_TO_EMAIL or CONTACT_FROM_EMAIL is missing');
    return false;
  }
  try {
    const { error } = await new Resend(RESEND_API_KEY).emails.send({
      from: CONTACT_FROM_EMAIL,
      to: CONTACT_TO_EMAIL,
      replyTo: email,
      subject: `Contato pelo portfólio: ${name}`,
      text: `Nome: ${name}\nE-mail: ${email}\nTelefone: ${phone || 'não informado'}\n\n${message}`
    });
    if (error) console.error('Contact form: Resend refused the message', error.name);
    return !error;
  } catch (error) {
    console.error('Contact form: could not reach Resend', error instanceof Error ? error.name : error);
    return false;
  }
}

export async function sendContact(_previous: ContactState, form: FormData): Promise<ContactState> {
  // People never see this field. Bots that fill it get a normal answer and no message is sent.
  if (form.get('trap')) return { status: 'sent' };

  const values = readValues(form);
  const parsed = schema.safeParse(values);
  if (!parsed.success) {
    const errors: ContactState['errors'] = {};
    for (const { path, message } of parsed.error.issues) {
      const field = path[0] as FieldName;
      errors[field] ??= message as ErrorCode;
    }
    return { status: 'invalid', errors, values };
  }

  const forwarded = (await headers()).get('x-forwarded-for');
  if (isRateLimited(forwarded?.split(',')[0].trim() || 'unknown')) return { status: 'limited', values };

  return (await deliver(parsed.data)) ? { status: 'sent' } : { status: 'failed', values };
}
