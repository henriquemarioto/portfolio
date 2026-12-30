import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, test } from '@playwright/test';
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

for (const [slug, cover, drawing] of [
  ['rabbitmq-flow', 'Canvas do RabbitMQ Flow', 'flow'],
  ['ticket-platform', 'Página inicial do Ticket Platform', 'seats']
]) {
  test(`${slug} shows the cover, then the drawing, then four features`, async ({ page }) => {
    await page.goto(`/projects/${slug}`);
    const topOf = async (locator: Locator) => (await locator.boundingBox())?.y ?? Number.NaN;
    const features = page.locator('figure:has(h3)');
    await expect(features).toHaveCount(4);
    await expect(features.getByRole('img')).toHaveCount(4);
    const title = await topOf(page.getByRole('heading', { level: 1 }));
    const image = await topOf(page.getByRole('img', { name: cover }));
    const ascii = await topOf(page.locator(`canvas[data-ascii="${drawing}"]`));
    expect(image).toBeGreaterThan(title);
    expect(ascii).toBeGreaterThan(image);
    expect(await topOf(features.first())).toBeGreaterThan(ascii);
  });
}

test('the RabbitMQ Flow cover plays by itself, and rests with reduced motion', async ({ page }) => {
  await page.goto('/projects/rabbitmq-flow');
  const video = page.locator('video');
  const time = () => video.evaluate((element: HTMLVideoElement) => element.currentTime);
  await video.scrollIntoViewIfNeeded();
  await expect.poll(time).toBeGreaterThan(0.3);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(video).toBeHidden();
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.paused)).toBe(true);
  await expect(page.getByRole('img', { name: 'Canvas do RabbitMQ Flow' })).toBeVisible();
});

test('the header stays on top, readable, and leaves section titles in view', async ({ page }) => {
  await page.goto('/');
  const header = page.getByRole('banner');
  const ground = () => header.evaluate(element => getComputedStyle(element).backgroundColor);
  expect(await ground()).toBe('rgba(0, 0, 0, 0)');
  for (const name of ['Projetos', 'Sobre', 'Stack', 'Contato']) {
    const link = header.getByRole('link', { name, exact: true });
    const target = page.locator((await link.getAttribute('href'))?.replace('/', '') ?? '');
    await link.click();
    // The section stops right below the header, give or take its own scroll margin.
    const gap = async () => {
      const bar = await header.boundingBox();
      const section = await target.boundingBox();
      return bar && section ? section.y - bar.y - bar.height : Number.NaN;
    };
    await expect(async () => {
      expect(await gap()).toBeLessThan(60);
      expect(await gap()).toBeGreaterThanOrEqual(-2);
    }).toPass();
    expect((await header.boundingBox())?.y).toBe(0);
    expect(await ground()).toBe('rgb(0, 0, 0)');
  }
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
  ['/en/nothing', 'This page has sunk'],
  // These skip the proxy, so they reach the pages without a language.
  ['/nada.html', 'Esta página afundou'],
  ['/projects/nada.png', 'Esta página afundou'],
  ['/x.y/projects/rabbitmq-flow', 'Esta página afundou'],
  ['/api', 'Esta página afundou'],
  ['/api/nada', 'Esta página afundou'],
  ['/en/nothing.html', 'This page has sunk']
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

test('project cards grow and lean towards the pointer, then rest', async ({ page, isMobile }) => {
  test.skip(isMobile, 'needs a mouse');
  await page.goto('/');
  const box = page.getByRole('img', { name: 'Canvas do RabbitMQ Flow' }).locator('..');
  await box.scrollIntoViewIfNeeded();
  // The frame around the card never moves, so measure from it.
  const card = await box.locator('..').boundingBox();
  if (!card) throw new Error('The card is not on screen');
  const transform = () => box.evaluate(element => element.style.transform);
  const zoom = async () => Number((await transform()).match(/scale\((.+)\)/)?.[1] ?? 1);
  const middle = card.y + card.height / 2;
  expect(await transform()).toBe('');

  await page.mouse.move(card.x + card.width - 40, middle);
  await expect.poll(zoom).toBeCloseTo(1.04, 3);
  expect(await transform()).toMatch(/rotateY\([89]\./);

  // Just outside the card it reacts in full, further away less, and then it rests.
  await page.mouse.move(card.x - 25, middle);
  await expect.poll(transform).toContain('rotateY(-10deg');
  expect(await zoom()).toBeCloseTo(1.04, 3);
  await page.mouse.move(card.x - 64, middle);
  await expect.poll(zoom).toBeCloseTo(1.02, 3);
  await page.mouse.move(card.x + card.width / 2, card.y - 110);
  await expect.poll(transform).toBe('');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.mouse.move(card.x + card.width - 40, middle);
  await page.waitForTimeout(300);
  expect(await transform()).toBe('');
});

test('the seat under the pointer lights up right away', async ({ page, isMobile }) => {
  test.skip(isMobile, 'needs a mouse');
  await page.goto('/projects/ticket-platform');
  const map = page.locator('canvas[data-ascii="seats"]');
  // It starts drawing only when it gets near the screen.
  await map.evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect(map).toHaveAttribute('data-ready', 'true');
  const box = await map.boundingBox();
  if (!box) throw new Error('The seat map is not on screen');

  // Only the seat under the pointer is pure white.
  const litSeat = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const { width, height } = canvas;
      const pixels = canvas.getContext('2d')?.getImageData(0, 0, width, height).data ?? [];
      const density = width / canvas.clientWidth;
      const xs: number[] = [];
      const ys: number[] = [];
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i] < 240 || pixels[i + 3] < 240) continue;
        xs.push(((i / 4) % width) / density);
        ys.push(Math.floor(i / 4 / width) / density);
      }
      return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
    });

  for (const [left, top] of [
    [0.2, 0.4],
    [0.7, 0.85],
    [0.35, 0.6]
  ]) {
    const x = box.width * left;
    const y = box.height * top;
    await page.mouse.move(box.x + x, box.y + y);
    await page.waitForTimeout(120);
    const seat = await litSeat();
    // Half a seat, plus a little for the shape of the characters.
    expect(Math.abs(seat.x - x), `across, at ${left}`).toBeLessThan(18);
    expect(Math.abs(seat.y - y), `down, at ${top}`).toBeLessThan(18);
  }
});

test('a free seat is picked with a click and released with another', async ({ page }) => {
  await page.goto('/projects/ticket-platform');
  const map = page.locator('canvas[data-ascii="seats"]');
  // It starts drawing only when it gets near the screen.
  await map.evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect(map).toHaveAttribute('data-ready', 'true');
  const box = await map.boundingBox();
  if (!box) throw new Error('The seat map is not on screen');

  // A picked seat is a solid white block, unlike the thin characters of the others.
  const whitePixels = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const data = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data ?? [];
      let count = 0;
      for (let i = 0; i < data.length; i += 4) if (data[i] > 240 && data[i + 3] > 240) count++;
      return count / (canvas.width / canvas.clientWidth) ** 2;
    });

  // Which seats are free changes all the time, so look for one along a row.
  const y = box.y + box.height * 0.6;
  let x = box.x + box.width * 0.1;
  const cursor = () => map.evaluate(element => element.style.cursor);
  for (; x < box.x + box.width * 0.9; x += 12) {
    await page.mouse.move(x, y);
    // Two frames, so the cursor belongs to this seat and not to the previous one.
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    await page.waitForTimeout(60);
    if ((await cursor()) === 'pointer') break;
  }
  expect(await cursor()).toBe('pointer');
  const before = await whitePixels();
  await page.mouse.click(x, y);
  await expect.poll(whitePixels).toBeGreaterThan(before + 80);
  await page.waitForTimeout(1500);
  expect(await whitePixels(), 'the crowd does not take it').toBeGreaterThan(before + 80);
  await page.mouse.click(x, y);
  await expect.poll(whitePixels).toBeLessThan(before + 20);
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

/** Counts the painted pixels in the upper half of the solid, where the water never reaches. */
const inkOfSolid = (page: Page) =>
  page
    .locator('canvas[data-ascii="sea"]')
    .first()
    .evaluate((canvas: HTMLCanvasElement) => {
      const solid = document.querySelector<HTMLElement>('[data-solid]');
      const context = canvas.getContext('2d');
      if (!solid || !context) return -1;
      const density = canvas.width / canvas.clientWidth;
      const { data } = context.getImageData(
        solid.offsetLeft * density,
        solid.offsetTop * density,
        solid.offsetWidth * density,
        (solid.offsetHeight / 2) * density
      );
      let count = 0;
      for (let i = 3; i < data.length; i += 4) if (data[i] > 60) count++;
      return count;
    });

for (const path of ['/', '/nowhere/at-all']) {
  test(`${path} has a solid that breaks after many quick clicks and rebuilds itself`, async ({ page }) => {
    await page.goto(path);
    const button = page.locator('[data-solid]');
    await expect(button).toBeVisible();
    await expect.poll(() => inkOfSolid(page)).toBeGreaterThan(1000);
    const whole = await inkOfSolid(page);
    await button.focus();
    for (let i = 0; i < 7; i++) await page.keyboard.press('Enter');
    await expect.poll(() => inkOfSolid(page), { timeout: 10_000 }).toBeLessThan(whole * 0.05);
    await expect(button).toHaveCSS('cursor', 'default');
    await expect(button).toHaveCSS('cursor', 'pointer', { timeout: 15_000 });
    expect(await inkOfSolid(page)).toBeGreaterThan(whole * 0.6);
  });
}

test('the M never breaks with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const button = page.locator('[data-solid]');
  await expect(button).toBeVisible();
  const whole = await inkOfSolid(page);
  await button.focus();
  for (let i = 0; i < 8; i++) await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  // An even number of clicks brings the first colours back.
  expect(await inkOfSolid(page)).toBe(whole);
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
