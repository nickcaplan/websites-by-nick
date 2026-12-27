import {test,expect} from '@playwright/test';

// Nick, 27 December 2026: on every button or CTA the icon sits immediately after
// the words - an 8px gap - and the icon and label centre together as one group.
// The icon is always on the right, inside the pill, and never wraps onto a line
// of its own. List rows and cards that anchor an arrow at the far edge, plain
// text links, icon-only controls and the cookie banner are not matched here.
const routes = {
  '/': '.cta:has(.link-action-icon)',
  '/about/': '.cta:has(.link-action-icon)',
  '/contact/': '.contact-form .button-primary, .footer-cta.cta:has(.link-action-icon)',
};

for (const width of [320, 390, 1280]) for (const scale of [1, 2]) test(`pill label and icon sit together after the words ${width} ${scale}x text`, async ({page}) => {
  test.setTimeout(60000);
  await page.setViewportSize({width, height: 1000});
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.addInitScript(() => localStorage.setItem('nick-theme', 'light'));
  for (const [route, selector] of Object.entries(routes)) {
    await page.goto(route);
    await page.evaluate(s => {
      if (s === 2) {
        // Double every text size except the icons: their size is set in em, so it
        // follows the label's text automatically.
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
        const rects = [];
        let n;
        while ((n = walk.nextNode())) {
          if (!n.textContent.trim()) continue;
          if (icon && icon.contains(n)) continue;
          const r = document.createRange();
          r.selectNodeContents(n);
          for (const box of r.getClientRects()) if (box.width > 1) rects.push(box);
        }
        const i = icon.getBoundingClientRect();
        // The word the icon follows: the rightmost text box on the icon's line.
        const mid = (i.top + i.bottom) / 2;
        const near = rects.filter(r => Math.abs((r.top + r.bottom) / 2 - mid) < Math.max(12, i.height / 2));
        const lastLine = (near.length ? near : rects).reduce((lowest, r) => (!lowest || r.right > lowest.right ? r : lowest), null);
        const left = Math.min(...rects.map(r => r.left), i.left);
        const right = Math.max(...rects.map(r => r.right), i.right);
        const labelTop = Math.min(...rects.map(r => r.top));
        const labelBottom = Math.max(...rects.map(r => r.bottom));
        return {
          label: el.textContent.trim().replace(/\s+/g, ' '),
          gap: i.left - lastLine.right,
          offCentre: (left + right) / 2 - (b.left + b.right) / 2,
          iconInside: i.left >= b.left && i.right <= b.right,
          sameLine: i.top < lastLine.bottom + 1 && i.bottom > lastLine.top - 1,
          iconCentreY: (i.top + i.bottom) / 2,
          labelTop,
          labelBottom,
          contentFits: left >= b.left - 1 && right <= b.right + 1,
          labelCentreY: (labelTop + labelBottom) / 2,
          lines: new Set(rects.map(r => Math.round(r.top))).size,
        };
      });
      expect(g.iconInside, `${route} ${g.label}: icon inside the pill`).toBe(true);
      // Centring can only be judged while the label fits inside the pill; an
      // enlarged label that overflows is a separate layout question.
      if (g.contentFits) expect(Math.abs(g.offCentre), `${route} ${g.label}: label and icon centred in the pill`).toBeLessThanOrEqual(5);
      if (g.lines === 1) {
        // One line: the icon follows the last word at about 8px.
        expect(g.gap, `${route} ${g.label}: gap from the last word to the icon`).toBeGreaterThanOrEqual(3);
        expect(g.gap, `${route} ${g.label}: gap from the last word to the icon`).toBeLessThanOrEqual(13);
        expect(g.sameLine, `${route} ${g.label}: icon on the label's line`).toBe(true);
      } else {
        // A label that wraps at enlarged text keeps the icon beside the label
        // rather than stranded on a line of its own.
        expect(g.iconCentreY, `${route} ${g.label}: icon beside the wrapped label`).toBeGreaterThanOrEqual(g.labelTop - 1);
        expect(g.iconCentreY, `${route} ${g.label}: icon beside the wrapped label`).toBeLessThanOrEqual(g.labelBottom + 1);
      }
    }
  }
});
