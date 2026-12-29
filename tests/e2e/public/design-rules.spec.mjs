// The design rules (qa/design-rules.md) on the real pages, at both widths.
// Runs in the browser job, which already serves the site and has a browser.
import { test, expect } from '@playwright/test';
import { audit } from '../../../qa/screen-rules.mjs';
import { ROUTES } from '../../../qa/screen-rules-site.mjs';

test.skip(({ browserName }) => browserName !== 'chromium', 'one engine is enough for a DOM audit');

test('the pages pass the design rules', async () => {
  const base = `http://127.0.0.1:${process.env.PLAYWRIGHT_PORT}`;
  const { findings } = await audit({
    base,
    routes: ROUTES,
    widths: [390, 1440],
    executable: process.env.SCREEN_RULES_BROWSER_PATH || undefined,
    sameSite: ['https://websitesbynick.co.uk'],
  });
  const errors = findings
    .filter((f) => f.severity === 'error')
    .map((f) => `${f.check} ${f.route} @${f.width}: ${f.message}`);
  expect(errors, errors.join('\n')).toEqual([]);
});
