import { test, expect } from '@playwright/test';

const primary = ['Home', 'About', 'Pricing', 'Charity', 'Contact'];
const routes = ['/', '/about/', '/pricing/', '/charity/', '/contact/', '/privacy/', '/experience/'];

for (const width of [320, 390]) {
  for (const scale of [1, 2]) {
    test(`phone navigation fits without scrolling at ${width}px and ${scale * 100}% text`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
      for (const route of routes) {
        await test.step(route, async () => {
          await page.goto(route);
          const legacy = route === '/experience/';
          const nav = page.locator(legacy ? '.nav-chips' : 'header nav');
          const links = nav.getByRole('link');
          const labels = legacy ? ['Home', 'About', 'Experience', 'Pricing', 'Charity', 'Contact'] : primary;
          await expect(links).toHaveText(labels);
          await page.evaluate(() => document.fonts.ready);
          // The site's nav sizes are in px; changing only the root size would
          // not enlarge the labels. Double the actual font size for this check.
          if (scale === 2) await links.evaluateAll(items => items.forEach(link => {
            link.style.fontSize = `${2 * parseFloat(getComputedStyle(link).fontSize)}px`;
          }));
          await expect.poll(() => nav.evaluate(element => ({
            x: element.scrollWidth - element.clientWidth,
            y: element.scrollHeight - element.clientHeight,
          }))).toEqual({ x: 0, y: 0 });
          for (const link of await links.all()) {
            await expect(link).toBeInViewport({ ratio: 0.99 });
            const { width, height } = await link.boundingBox();
            expect(width).toBeGreaterThanOrEqual(44);
            expect(height).toBeGreaterThanOrEqual(44);
          }
        });
      }
    });
  }
}
