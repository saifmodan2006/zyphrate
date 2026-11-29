import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('clicks near the edge of landing and speed test controls register', async ({
  page,
}) => {
  await page.goto('/');
  const openTest = page
    .getByRole('main')
    .getByRole('link', { name: 'Start speed test', exact: true })
    .first();
  await openTest.scrollIntoViewIfNeeded();
  await openTest.evaluate(async (link) => {
    const animations =
      link.closest('.landing-hero-copy')?.getAnimations() ?? [];
    await Promise.all(animations.map((animation) => animation.finished));
  });
  const bounds = await openTest.boundingBox();
  if (!bounds) throw new Error('The landing speed test link is missing.');
  await page.mouse.move(
    bounds.x + bounds.width / 2,
    bounds.y + bounds.height - 1,
  );
  await openTest.evaluate(async (link) => {
    await Promise.all(
      link.getAnimations().map((animation) => animation.finished.catch(() => undefined)),
    );
  });
  await page.mouse.down();
  await page.mouse.up();
  await expect(page).toHaveURL(/\/speed-test$/);

  const start = page.getByRole('button', { name: 'Start Test', exact: true });
  await start.click({ position: { x: 0, y: 17 }, delay: 280 });
  await expect(page.getByRole('button', { name: 'Cancel Test' })).toBeVisible();
});

test('the landing page presents the platform before opening the speed test', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Know your connection.' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Start Test', exact: true }),
  ).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await expect(page.locator('.landing-art')).toHaveCSS('animation-name', 'none');
  await expect(page.locator('.landing')).toHaveCSS('background-color', 'rgb(8, 8, 8)');
  await expect(page.getByText('Example result', { exact: true })).toBeVisible();
  const accessibility = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(accessibility.violations).toEqual([]);
  await page.getByRole('link', { name: 'Explore features' }).click();
  await expect(page).toHaveURL(/#features$/);
  await expect(
    page.getByRole('heading', { name: 'Go beyond the speed test.' }),
  ).toBeInViewport();
  await page.getByRole('link', { name: 'Speed test', exact: true }).click();
  await expect(page).toHaveURL(/\/speed-test$/);
  await expect(
    page.getByRole('button', { name: 'Start Test', exact: true }),
  ).toBeVisible();
});

test('runs a genuine guest test and saves the result', async ({ page }) => {
  await page.goto('/speed-test');
  await page.getByLabel('Measurement server').selectOption('local');
  await page.getByLabel('Test mode').selectOption('saver');
  await page.getByLabel('Payload budget (MiB)').fill('2');
  await page.getByRole('button', { name: 'Start Test', exact: true }).click();
  await expect(
    page.getByRole('link', { name: 'View full result' }),
  ).toBeVisible({ timeout: 38_000 });
  const values = await page.locator('.metric strong').allTextContents();
  expect(Number.parseFloat(values[0])).toBeGreaterThan(0);
  expect(Number.parseFloat(values[1])).toBeGreaterThan(0);
  await page.getByRole('link', { name: 'View full result' }).click();
  await expect(page).toHaveURL(/\/results\/[a-f0-9-]+$/, { timeout: 20_000 });
  await expect(page.getByText(/Packet loss unavailable/)).toBeVisible();
  await page.getByRole('button', { name: 'Calculate ZQI' }).click();
  await expect(page.getByText(/measurement completeness/)).toBeVisible({
    timeout: 20_000,
  });
  await page.getByRole('link', { name: 'Test History', exact: true }).click();
  await expect(page).toHaveURL(/\/history$/, { timeout: 20_000 });
  await expect(page.getByRole('row')).toHaveCount(2);
});

test('cancels a test and leaves history empty', async ({ page }) => {
  await page.goto('/speed-test');
  await page.getByRole('button', { name: 'Start Test', exact: true }).click();
  await page.getByRole('button', { name: 'Cancel Test', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Retry Test' })).toBeVisible({
    timeout: 12_000,
  });
  await page.getByRole('link', { name: 'Test History', exact: true }).click();
  await expect(page).toHaveURL(/\/history$/, { timeout: 20_000 });
  await expect(page.getByText('No matching saved measurements')).toBeVisible();
});

test('opens the command palette with a keyboard shortcut', async ({ page }) => {
  await page.goto('/speed-test');
  await page.getByRole('button', { name: 'Search tools' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  await page.keyboard.press('ControlOrMeta+k');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('textbox', { name: 'Find a page' }).fill('detective');
  await page.getByRole('button', { name: 'Connection Detective' }).click();
  await expect(
    page.getByRole('heading', { name: 'Connection Detective' }),
  ).toBeVisible();
});

test('the speed test works at supported widths and passes automated accessibility checks', async ({
  page,
}) => {
  for (const width of [360, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/speed-test');
    await expect(
      page.getByRole('heading', { name: 'Internet speed test' }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Start Test', exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(result.violations).toEqual([]);
  await page.getByRole('button', { name: 'Cycle color theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  const light = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(light.violations).toEqual([]);
});

test('handles unavailable native capability', async ({ page }) => {
  await page.goto('/network');
  await expect(
    page.getByText('Interface addresses and link details', { exact: false }),
  ).toBeVisible();
  await page.getByLabel('File size (MB)').fill('500');
  await page.getByLabel('Transfer speed (Mbps)').fill('100');
  await expect(page.getByText(/40.0 seconds/)).toBeVisible();
});

test('requires consent before an Expert test', async ({ page }) => {
  await page.goto('/speed-test');
  await page.getByLabel('Test mode').selectOption('expert');
  await page.getByRole('button', { name: 'Start Test', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Run an Expert test?' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Start Test', exact: true }),
  ).toBeVisible();
});

test('declines to run a new measurement when offline', async ({
  page,
  context,
}) => {
  await page.goto('/speed-test');
  await context.setOffline(true);
  await expect(page.getByText(/You’re offline/)).toBeVisible();
  await page.getByRole('button', { name: 'Start Test', exact: true }).click();
  await expect(
    page.getByRole('region', { name: 'Speed Test' }).getByRole('alert'),
  ).toContainText('Connect to the internet');
});
