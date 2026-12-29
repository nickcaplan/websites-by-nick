// The shared checks' own fixtures, run where a browser exists. The browser job
// has Chromium; the Node-only unit job does not, so the fixture tests live here
// rather than on the unit path.
import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';

test('the shared checks pass their own fixtures', async () => {
  // qa/screen-rules.test.mjs holds the fixtures: a faulty page that must trip
  // every check, a clean page that must trip none, a click that removes the
  // marked content, a page that never settles, and content that keeps moving.
  const output = execFileSync(process.execPath, ['--test', 'qa/screen-rules.test.mjs'], {
    encoding: 'utf8',
    env: { ...process.env },
  });
  expect(output).toMatch(/# fail 0/);
});
