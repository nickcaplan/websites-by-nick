import { expect, test } from '@playwright/test';

for (const width of [320, 390, 450, 768, 901, 1366]) {
  test(`homepage headline stays inside the frame at 200% text size (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);

    const firstLine = page.locator('#hero-title .line').first();
    const geometry = () => firstLine.evaluate((first) => {
      const rect = (selector) => document.querySelector(selector).getBoundingClientRect();
      const bounds = (element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return [...range.getClientRects()];
      };
      const frame = rect('.pf-frame');
      const bulb = rect('.desktop-bulb');
      const firstParts = bounds(first);
      const parts = [...firstParts, ...bounds(document.querySelector('#hero-title .last em'))];
      return {
        firstRows: new Set(firstParts.map(({ top }) => top)).size,
        frameContainsText: parts.every((part) => part.left > frame.left && part.right < frame.right
          && part.top > frame.top && part.bottom < frame.bottom),
        textClearsBulb: parts.every((part) => part.right < bulb.left || part.bottom <= bulb.top
          || part.top >= bulb.bottom),
        horizontalOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        fontSize: parseFloat(getComputedStyle(first).fontSize),
      };
    });

    const normal = await geometry();
    expect(normal).toMatchObject({ firstRows: 1, frameContainsText: true, horizontalOverflow: false });

    // Double the rendered font sizes, not the viewport or the root size.
    // This is the cross-browser layout regression; native Firefox zoom is a separate manual check.
    await page.locator('#hero-title .line, #hero-title .desktop-bulb').evaluateAll((elements) => {
      const sizes = elements.map((element) => parseFloat(getComputedStyle(element).fontSize));
      elements.forEach((element, i) => element.style.setProperty('font-size', `${sizes[i] * 2}px`, 'important'));
    });
    await expect.poll(geometry).toMatchObject({
      frameContainsText: true,
      textClearsBulb: true,
      horizontalOverflow: false,
    });
    const large = await geometry();
    expect(large.fontSize).toBeCloseTo(normal.fontSize * 2, 2);
    if (width === 450 || width === 1366) expect(large.firstRows).toBe(2);
  });
}
