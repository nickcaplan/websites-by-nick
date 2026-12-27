import {test,expect} from '@playwright/test';

// Nick, 27 December 2026: on a pill the label is centred in the space between the
// pill's left edge and its fixed right-hand icon, so the gap either side of the
// label matches and the icon keeps its 1rem inset. The label is no longer centred
// in the whole pill, which left a wide gap on the left and crowded the icon.
const routes = {
  '/': '.cta:has(>.link-action-icon)',
  '/about/': '.cta:has(>.link-action-icon)',
  '/contact/': '.contact-form .button-primary, .footer-cta.cta:has(>.link-action-icon)',
};

for (const width of [320, 390, 1280]) for (const scale of [1, 2]) test(`pill label sits between its left edge and icon ${width} ${scale}x text`, async ({page}) => {
  test.setTimeout(60000);
  await page.setViewportSize({width, height: 1000});
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.addInitScript(() => localStorage.setItem('nick-theme', 'light'));
  for (const [route, selector] of Object.entries(routes)) {
    await page.goto(route);
    await page.evaluate(s => {
      if (s === 2) {
        // Double every text size except the icons: their size is set in em, so it
        // follows the label's text automatically and stays in its reserved lane.
        const els = [...document.querySelectorAll('body *')].filter(e => !e.closest('.link-action-icon') && !e.matches('svg, svg *'));
        const sizes = els.map(e => parseFloat(getComputedStyle(e).fontSize));
        els.forEach((e, i) => e.style.setProperty('font-size', sizes[i] * 2 + 'px', 'important'));
      }
    }, scale);
    await page.evaluate(() => document.fonts.ready);
    const pills = await page.locator(selector).all();
    expect(pills.length, `${route} has a pill with a right-hand icon`).toBeGreaterThan(0);
    for (const pill of pills) {
      const g = await pill.evaluate(el => {
        const b = el.getBoundingClientRect();
        const icon = el.querySelector('.mail-icon, .link-action-icon');
        const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        let first = null, last = null, n;
        while ((n = walk.nextNode())) {
          if (!n.textContent.trim()) continue;
          if (icon && icon.contains(n)) continue;
          if (!first) first = n;
          last = n;
        }
        const range = document.createRange();
        range.setStart(first, 0);
        range.setEnd(last, last.textContent.length);
        const t = range.getBoundingClientRect();
        const i = icon.getBoundingClientRect();
        return {
          label: el.textContent.trim().replace(/\s+/g, ' '),
          leftGap: t.left - b.left,
          gapToIcon: i.left - t.right,
          labelCentre: (t.left + t.right) / 2,
          edgeToIconCentre: (b.left + i.left) / 2,
          iconInside: i.left >= b.left && i.right <= b.right,
          iconCentreY: (i.top + i.bottom) / 2,
          pillCentreY: (b.top + b.bottom) / 2,
          wraps: range.getClientRects().length > 1,
        };
      });
      expect(g.leftGap, `${route} ${g.label}: gap before the label`).toBeGreaterThan(0);
      expect(Math.abs(g.leftGap - g.gapToIcon), `${route} ${g.label}: equal gaps either side of the label`).toBeLessThanOrEqual(1.5);
      expect(Math.abs(g.labelCentre - g.edgeToIconCentre), `${route} ${g.label}: label centred between edge and icon`).toBeLessThanOrEqual(1.5);
      expect(g.iconInside, `${route} ${g.label}: icon inside the pill`).toBe(true);
      expect(Math.abs(g.iconCentreY - g.pillCentreY), `${route} ${g.label}: icon vertically centred`).toBeLessThanOrEqual(1);
    }
  }
});
