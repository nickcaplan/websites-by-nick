import {test,expect} from '@playwright/test';

// Nick's rule, 27 December 2026 (shared guard, same test as Friends of Ashley
// and Samantha Fernando): a button's icon always sits to the right of its label.
// This guard fails if a labelled control shows an icon before its first word.
// Websites by Nick's arrows are typed glyphs today, so the drawn-arrow half of
// the shared guard does not apply here yet.
const ROUTES = ['/', '/about/', '/contact/', '/pricing/', '/privacy/'];
const CONTROL = 'button, a.cta, a.footer-cta, a[class*="button"], a[class*="cta"], a[class*="action"], [class*="pill"], .card a.go';

for (const route of ROUTES) test(`button icons sit to the right of their label ${route}`, async ({page}) => {
  await page.addInitScript(() => localStorage.setItem('nick-theme', 'light'));
  await page.goto(route);
  const offenders = await page.evaluate(selector => {
    const found = [];
    for (const el of document.querySelectorAll(selector)) {
      if (el.getBoundingClientRect().width === 0) continue;
      if (el.getAttribute('role') === 'option') continue; // list rows are exempt
      const label = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!label) continue; // icon-only control: no label for an icon to sit left of
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
      let seenText = false;
      let node = walker.nextNode();
      while (node) {
        if (node.nodeType === Node.TEXT_NODE) {
          if (node.textContent.trim()) seenText = true;
        } else if (!seenText && /^(SVG|IMG|I)$/.test(node.tagName)) {
          found.push({label: label.slice(0, 40), reason: `icon ${node.tagName.toLowerCase()} before the label`});
        }
        node = walker.nextNode();
      }
    }
    return found;
  }, CONTROL);
  expect(offenders, `${route} has ${JSON.stringify(offenders)}`).toEqual([]);
});
