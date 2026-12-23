import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import sharp from 'sharp';

const PAGES = ['/', '/en', '/projects/rabbitmq-flow', '/en/projects/ticket-platform'];

/** Fails the test on uncaught errors and on console errors. */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => message.type() === 'error' && errors.push(message.text()));
  return errors;
}

/** Counts the painted pixels of a canvas. */
const inkOf = (page: Page, kind: string) =>
  page
    .locator(`canvas[data-ascii="${kind}"]`)
    .first()
    .evaluate((canvas: HTMLCanvasElement) => {
      const pixels = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data ?? [];
      let count = 0;
      for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 60) count++;
      return count;
    });

const snapshot = (page: Page, kind: string) =>
  page
    .locator(`canvas[data-ascii="${kind}"]`)
    .first()
    .evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());

for (const path of PAGES) {
  test(`${path} loads clean, fits the screen and is accessible`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(path);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('canvas[data-ready]').first()).toBeVisible();
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      // Phones widen innerWidth to fit an overflow, so compare with the width that was asked for.
      const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(contentWidth, `content width at ${width}px`).toBeLessThanOrEqual(width);
    }
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map(node => node.html).join(' ')}`)).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('Portuguese is the default, whatever the browser prefers', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'en-US' });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Paulo Marioto');
  await context.close();
});

test('switching language keeps the page', async ({ page }) => {
  await page.goto('/projects/rabbitmq-flow');
  await page.getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL('/en/projects/rabbitmq-flow');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('link', { name: 'View the code' })).toBeVisible();
  await page.getByRole('link', { name: 'Português' }).click();
  await expect(page).toHaveURL('/projects/rabbitmq-flow');
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
});

test('goes from the home page through both cases and back to a section', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Ler o caso: RabbitMQ Flow' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('RabbitMQ Flow');
  await page.getByRole('link', { name: 'Ticket Platform' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ticket Platform');
  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Sobre' }).click();
  await expect(page).toHaveURL('/#about');
  await expect(page.getByRole('heading', { name: 'Sobre' })).toBeInViewport();
});

test('the first Tab offers to skip to the content', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Pular para o conteúdo' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page.locator('#content')).toBeFocused();
});

for (const [path, title] of [
  ['/nada', 'Esta página afundou'],
  ['/projects/nada', 'Esta página afundou'],
  ['/en/nothing', 'This page has sunk']
]) {
  test(`${path} answers 404 in the right language`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await expect(page).toHaveTitle(title);
  });
}

test('drawings move, and stay still with reduced motion', async ({ page }) => {
  await page.goto('/');
  await expect.poll(() => inkOf(page, 'sea')).toBeGreaterThan(5000);
  const before = await snapshot(page, 'sea');
  await expect.poll(() => snapshot(page, 'sea')).not.toBe(before);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(300);
  const still = await snapshot(page, 'sea');
  await page.waitForTimeout(400);
  expect(await snapshot(page, 'sea')).toBe(still);
  expect(await inkOf(page, 'sea')).toBeGreaterThan(5000);
});

test('the portrait reacts to a click and puts itself back together', async ({ page }) => {
  await page.goto('/');
  const portrait = page.getByRole('button', { name: /^Retrato em ASCII/ });
  await portrait.scrollIntoViewIfNeeded();
  await expect(portrait.locator('canvas')).toHaveAttribute('data-ready', 'true');

  // Blue marks characters away from their place. The graphics card draws them, so read a screenshot.
  const blue = async () => {
    const { data, info } = await sharp(await portrait.screenshot())
      .raw()
      .toBuffer({ resolveWithObject: true });
    let count = 0;
    for (let i = 0; i < data.length; i += info.channels) if (data[i + 2] > data[i] + 60) count++;
    return count / (data.length / info.channels);
  };
  await expect.poll(blue).toBeGreaterThan(0.001);
  const calm = await blue();
  expect(calm).toBeLessThan(0.05);
  await portrait.focus();
  await page.keyboard.press('Enter');
  await expect.poll(blue, { intervals: [50] }).toBeGreaterThan(calm + 0.05);
  await expect.poll(blue, { timeout: 15_000 }).toBeLessThan(calm + 0.01);
});

test('the lens follows the pointer and returns to its place', async ({ page, isMobile }) => {
  test.skip(isMobile, 'needs a mouse');
  await page.goto('/');
  const box = page.locator('.lens').locator('..');
  await box.scrollIntoViewIfNeeded();
  const lensX = () => box.evaluate(element => Number(element.style.getPropertyValue('--lens-x')));
  expect(await lensX()).toBe(67);
  await box.hover({ position: { x: 60, y: 60 } });
  await expect.poll(lensX).toBeLessThan(15);

  // Just outside the card it still leans, and further away it rests.
  const card = await box.locator('..').boundingBox();
  if (!card) throw new Error('The card is not on screen');
  const transform = () => box.evaluate(element => element.style.transform);
  await page.mouse.move(card.x - 30, card.y + card.height / 2);
  await expect.poll(lensX).toBeGreaterThan(10);
  expect(await lensX()).toBeLessThan(60);
  expect(await transform()).toContain('rotateY(-');
  await page.mouse.move(card.x + card.width / 2, card.y - 110);
  await expect.poll(lensX).toBeGreaterThan(66);
  await expect.poll(transform).toBe('');
});

test('search engines get titles, languages, a sitemap and a share image', async ({ page, request }) => {
  await page.goto('/en/projects/ticket-platform');
  await expect(page).toHaveTitle('Ticket Platform, Paulo Marioto');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    /\/en\/projects\/ticket-platform$/
  );
  await expect(page.locator('link[hreflang="pt-BR"]')).toHaveAttribute(
    'href',
    /[^n]\/projects\/ticket-platform$/
  );
  const image = await page.locator('meta[property="og:image"]').getAttribute('content');
  const { pathname, search } = new URL(image ?? '');
  expect((await request.get(pathname + search)).headers()['content-type']).toBe('image/png');
  const sitemap = await (await request.get('/sitemap.xml')).text();
  expect(sitemap.match(/<loc>/g)).toHaveLength(6);
  expect(await (await request.get('/robots.txt')).text()).toContain('Sitemap: ');
});

test('the M shows a pointer and jumps out of the water on click', async ({ page }) => {
  await page.goto('/');
  const button = page.getByRole('button', { name: 'Fazer o M saltar da água' });
  await expect(button).toBeVisible();
  await expect(button).toHaveCSS('cursor', 'pointer');

  // Counts what is drawn right above the solid, a place only a jump reaches.
  const above = () =>
    page
      .locator('canvas[data-ascii="sea"]')
      .first()
      .evaluate((canvas: HTMLCanvasElement) => {
        const solid = document.querySelector<HTMLElement>('[data-solid]');
        const context = canvas.getContext('2d');
        if (!solid || !context) return -1;
        const density = canvas.width / canvas.clientWidth;
        const height = 26;
        const { data } = context.getImageData(
          solid.offsetLeft * density,
          (solid.offsetTop - height - 14) * density,
          solid.offsetWidth * density,
          height * density
        );
        let count = 0;
        for (let i = 3; i < data.length; i += 4) if (data[i] > 60) count++;
        return count;
      });
  const calm = await above();
  await button.focus();
  await page.keyboard.press('Enter');
  await expect.poll(above, { intervals: [40] }).toBeGreaterThan(calm + 400);
  await expect.poll(above, { timeout: 10_000 }).toBeLessThan(calm + 100);
});

test('the background current stays clear of the text', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    document.documentElement.style.scrollBehavior = 'auto';
    document.querySelector('#projects')?.scrollIntoView();
  });
  await expect.poll(() => inkOf(page, 'current')).toBeGreaterThan(100);
  const underTitle = () =>
    page
      .locator('canvas[data-ascii="current"]')
      .first()
      .evaluate((canvas: HTMLCanvasElement) => {
        const range = document.createRange();
        range.selectNodeContents(document.querySelector('#projects-title') as Element);
        const text = range.getBoundingClientRect();
        const box = canvas.getBoundingClientRect();
        const density = canvas.width / canvas.clientWidth;
        const pixels = canvas
          .getContext('2d')
          ?.getImageData(
            (text.left - box.left) * density,
            (text.top - box.top) * density,
            text.width * density,
            text.height * density
          ).data;
        return pixels?.some((value, i) => i % 4 === 3 && value > 0);
      });
  await expect.poll(underTitle).toBe(false);
});
