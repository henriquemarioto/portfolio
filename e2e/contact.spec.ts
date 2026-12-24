import { expect, type Page, test } from '@playwright/test';

const INBOX = 'http://127.0.0.1:3211';

// Each test comes from its own address, because the site limits messages per address.
test.beforeEach(async ({ page }, { testId }) => {
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': testId });
  await page.goto('/');
});

async function fill(page: Page, message: string) {
  await page.getByLabel('Nome').fill('Ana Teste');
  await page.getByLabel('E-mail').fill('ana@example.com');
  await page.getByLabel('Mensagem').fill(message);
}
const send = (page: Page) => page.getByRole('button', { name: 'Enviar mensagem' }).click();

test('delivers a message and offers to write another', async ({ page, request }, { testId }) => {
  await fill(page, `Olá ${testId}`);
  await send(page);
  await expect(page.getByRole('heading', { name: 'Mensagem enviada' })).toBeFocused();

  const inbox: { subject: string; reply_to: string; to: string; text: string }[] = await (
    await request.get(INBOX)
  ).json();
  const [message] = inbox.filter(({ text }) => text.includes(testId));
  expect(message).toMatchObject({
    to: 'inbox@example.com',
    reply_to: 'ana@example.com',
    subject: 'Contato pelo portfólio: Ana Teste'
  });
  expect(message.text).toContain('Telefone: não informado');

  await page.getByRole('button', { name: 'Escrever outra' }).click();
  await expect(page.getByLabel('Nome')).toBeFocused();
  await expect(page.getByLabel('Nome')).toHaveValue('');
});

test('points at what is missing and keeps what was typed', async ({ page }) => {
  await page.getByLabel('Nome').fill('Ana Teste');
  await page.getByLabel('E-mail').fill('ana@');
  await send(page);
  await expect(page.getByText('Escreva um e-mail válido, como nome@site.com.')).toBeVisible();
  await expect(page.getByText('Escreva sua mensagem.')).toBeVisible();
  await expect(page.getByLabel('E-mail')).toBeFocused();
  await expect(page.getByLabel('Nome')).toHaveValue('Ana Teste');
  await expect(page.getByLabel('E-mail')).toHaveValue('ana@');
});

test('says when delivery fails and keeps the message', async ({ page }) => {
  await fill(page, '[refuse] texto longo');
  await send(page);
  await expect(page.getByRole('alert').filter({ hasText: 'A mensagem não foi enviada' })).toBeVisible();
  await expect(page.getByLabel('Mensagem')).toHaveValue('[refuse] texto longo');
});

test('stops after five messages in a row', async ({ page }) => {
  for (let i = 0; i < 5; i++) {
    await fill(page, `Mensagem ${i}`);
    await send(page);
    await page.getByRole('button', { name: 'Escrever outra' }).click();
  }
  await fill(page, 'Mais uma');
  await send(page);
  await expect(page.getByText('Você já enviou várias mensagens.')).toBeVisible();
  await expect(page.getByLabel('Mensagem')).toHaveValue('Mais uma');
});

test('a bot that fills the hidden field sends nothing', async ({ page, request }, { testId }) => {
  await fill(page, `Bot ${testId}`);
  await page.locator('#trap').fill('spam');
  await send(page);
  await expect(page.getByRole('heading', { name: 'Mensagem enviada' })).toBeVisible();
  expect(await (await request.get(INBOX)).text()).not.toContain(testId);
});
