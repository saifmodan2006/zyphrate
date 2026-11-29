import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(process.cwd(), '../..');
const base = process.env.ZYPHRATE_TEST_WEB || 'http://127.0.0.1:3000';
const screenshots = resolve(root, 'docs/screenshots');
await mkdir(screenshots, { recursive: true });
const browser = await chromium.launch();
const records = [];
const errors = [];
function observe() {
  window.visual = { lcp: 0, cls: 0 };
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) window.visual.lcp = entry.startTime;
  }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries())
      if (!entry.hadRecentInput) window.visual.cls += entry.value;
  }).observe({ type: 'layout-shift', buffered: true });
}
try {
  for (const [width, height, name] of [
    [1440, 1000, 'speed-test'],
    [390, 844, 'mobile'],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      colorScheme: 'dark',
    });
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await page.addInitScript(observe);
    await page.goto(base, { waitUntil: 'networkidle' });
    await page.screenshot({ path: resolve(screenshots, name + '.png') });
    const timings = await page.evaluate(() => ({
      ...window.visual,
      fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
      domContentLoaded:
        performance.getEntriesByType('navigation')[0]?.domContentLoadedEventEnd,
    }));
    records.push({ width, height, ...timings });
    if (name === 'speed-test') {
      await page
        .getByRole('button', { name: 'Start Test', exact: true })
        .click();
      const link = page.getByRole('link', { name: 'View full result' });
      await link.waitFor({ timeout: 35_000 });
      await link.click();
      await page.waitForURL('**/results/*');
      await page.getByText(/Packet loss unavailable/).waitFor();
      await page.getByRole('button', { name: 'Calculate ZQI' }).click();
      await page
        .getByText(/measurement completeness/)
        .waitFor({ timeout: 15_000 });
      await page.mouse.move(12, 12);
      await page.screenshot({
        path: resolve(screenshots, 'measurement-result.png'),
        fullPage: true,
      });
    }
    await page.close();
  }
} finally {
  await browser.close();
}
await writeFile(
  resolve(root, 'docs/results/web-lab.json'),
  JSON.stringify(
    {
      conditions:
        'Headless Chromium, local Compose, one cold navigation per viewport, no CPU or connection throttling',
      observations: records,
      pageErrors: errors,
    },
    null,
    2,
  ) + '\n',
);
if (errors.length) {
  console.error(errors);
  process.exitCode = 1;
}
