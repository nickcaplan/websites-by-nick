import { test, expect } from '@playwright/test';

// Preview builds are for review, not measurement: on a preview host the consent
// prompt never appears, nothing is stored and analytics is never loaded. The
// live site keeps its prompt. The preview hostname is proxied onto the local
// server so the real host check runs in the page.
const previewHost = 'preview-test.websites-by-nick.pages.dev';
const proxyPreview = async page => {
  await page.route(`https://${previewHost}/**`, async route => {
    const url = new URL(route.request().url());
    try {
      const response = await route.fetch({ url: `http://127.0.0.1:${process.env.PLAYWRIGHT_PORT}${url.pathname}${url.search}` });
      await route.fulfill({ response });
    } catch {
      // The page moved on or cancelled the request while it was being proxied,
      // so there is no response left to hand back.
      await route.abort().catch(() => {});
    }
  });
};

const analyticsRequests = async page => {
  const requests = [];
  await page.route(/(googletagmanager|google-analytics|analytics\.google)\.com/, route => {
    requests.push(route.request().url());
    return route.fulfill({ contentType: 'application/javascript', body: '' });
  });
  return requests;
};

test('a preview host never asks for consent and never loads analytics', async ({ page }) => {
  const requests = await analyticsRequests(page);
  await proxyPreview(page);
  await page.goto(`https://${previewHost}/`);
  expect(await page.evaluate(() => document.documentElement.dataset.previewHost)).toBe('true');
  await expect(page.locator('#cookie-consent-panel')).toHaveCount(0);
  await expect(page.locator('[data-cookie-choice]')).toHaveCount(0);
  expect(await page.evaluate(() => 'gtag' in window)).toBe(false);
  expect(await page.evaluate(() => localStorage.getItem('websites-by-nick-cookie-preferences'))).toBeNull();
  expect(requests).toEqual([]);
});

test('a preview host hides the Cookie preferences control and the copy that points at it', async ({ page }) => {
  await proxyPreview(page);
  await page.goto(`https://${previewHost}/privacy/`);
  const control = page.locator('[data-cookie-preferences]');
  await expect(control).toHaveCount(1);
  await expect(control).toBeHidden();
  // The whole Cookie settings block goes: heading, intro, control and fallback.
  await expect(page.locator('#cookie-settings')).toBeHidden();
  const instructions = page.locator('[data-preview-hide]');
  await expect(instructions.first()).toBeHidden();
  // innerText, not textContent: hidden copy must be absent from what a reader sees.
  expect(await page.locator('section.privacy-details').innerText()).not.toContain('use Cookie preferences');
});

test('the live site still asks, and keeps the copy that points at the control', async ({ page }) => {
  const requests = await analyticsRequests(page);
  await page.goto('/privacy/');
  expect(await page.evaluate(() => document.documentElement.dataset.previewHost)).toBeUndefined();
  await expect(page.locator('[data-cookie-choice="analytics"]')).toBeVisible();
  await expect(page.locator('[data-cookie-preferences]')).toBeVisible();
  await expect(page.locator('#cookie-settings')).toBeVisible();
  expect(await page.locator('section.privacy-details').innerText()).toContain('use Cookie preferences');
  expect(requests).toEqual([]);
});
