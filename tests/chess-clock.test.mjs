// Content checks for the unlisted chess clock at /chess-clock/.
// Dependency-free: node --test tests/chess-clock.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import vm from 'node:vm';

const root = resolve(import.meta.dirname, '..');
const html = readFileSync(resolve(root, 'chess-clock/index.html'), 'utf8');

test('chess-clock: complete document, single heading, not indexed', () => {
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /<html lang="en">/);
  assert.match(html, /<title>[^<]+<\/title>/);
  assert.match(html, /<meta\s+name="viewport"\s+content="[^"]*width=device-width/);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.match(html, /<meta\s+name="robots"\s+content="noindex, nofollow"/);
});

test('chess-clock: no external requests, no analytics, no tracking', () => {
  assert.doesNotMatch(html, /src="https?:|href="https?:/);
  assert.doesNotMatch(html, /G-J3J3NS19ZS|googletagmanager|google-analytics|analytics\.js/);
  assert.doesNotMatch(html, /\bfetch\s*\(|XMLHttpRequest|sendBeacon|new Image\s*\(/);
});

test('chess-clock: favicons resolve to existing assets', () => {
  for (const m of html.matchAll(/<link[^>]+rel="(?:icon|apple-touch-icon)"[^>]*>/g)) {
    const href = m[0].match(/\shref="([^"]*)"/)[1];
    assert.ok(existsSync(resolve(root, href.slice(1))), href);
  }
});

// Nick asked for the clock to stay unlisted when it was built in November. On
// 2 January 2027 he approved the "Things I build" strand, which shows the clock
// as one of his own builds, so it is linked from exactly two places now: the
// strand on the homepage and the see-all page. It stays out of the main nav, out
// of the sitemap and out of robots.txt, and the page itself is still noindex, so
// the change is a link from his own work section, not an indexed page.
test('chess-clock: linked only from the Things I build strand', () => {
  for (const page of ['index.html', 'things-i-build/index.html']) {
    const source = readFileSync(resolve(root, page), 'utf8');
    assert.match(source, /\/chess-clock\//, page);
  }
  const others = ['about/index.html', 'pricing/index.html', 'charity/index.html', 'contact/index.html', 'privacy/index.html', 'prospects/index.html', 'experience/index.html'];
  for (const page of others) {
    const source = readFileSync(resolve(root, page), 'utf8');
    assert.doesNotMatch(source, /chess-clock/, page);
  }
  assert.doesNotMatch(readFileSync(resolve(root, 'sitemap.xml'), 'utf8'), /chess-clock/);
  assert.doesNotMatch(readFileSync(resolve(root, 'robots.txt'), 'utf8'), /chess-clock/);
});

test('chess-clock: still noindex, and not a nav destination', () => {
  assert.match(html, /<meta\s+name="robots"\s+content="noindex, nofollow"/);
  for (const page of ['index.html', 'things-i-build/index.html']) {
    const source = readFileSync(resolve(root, page), 'utf8');
    const nav = source.slice(source.indexOf('<nav'), source.indexOf('</nav>'));
    assert.doesNotMatch(nav, /chess-clock/, page);
  }
});

test('chess-clock: inline scripts parse', () => {
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(scripts.length >= 2);
  for (const script of scripts) new vm.Script(script[1], { filename: 'chess-clock/index.html' });
});

test('chess-clock: copy style rules (no em-dashes, no placeholder copy)', () => {
  assert.doesNotMatch(html, /—|–/);
  assert.doesNotMatch(html, /lorem|to be confirmed|TODO/i);
});

test('chess-clock: accessible controls and time choices', () => {
  for (const id of ['pause-btn', 'sheet-reset', 'settings-btn', 'start-btn', 'sound-toggle', 'moves-toggle']) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
  for (const minutes of [1, 3, 5, 10]) assert.match(html, new RegExp(`data-minutes="${minutes}"`));
  for (const inc of [0, 2, 3, 5]) assert.match(html, new RegExp(`data-inc="${inc}"`));
  for (const accent of ['green', 'peach', 'sky']) assert.match(html, new RegExp(`data-accent-pick="${accent}"`));
  assert.match(html, /aria-label="Pause"/);
  assert.match(html, /aria-label="Reset game"/);
  assert.match(html, /role="dialog" aria-modal="true"/);
  assert.match(html, /aria-pressed/);
});

test('chess-clock: one style only, no 15 minute option, 10 + 3 the default', () => {
  // Nick 21 Nov 2026: styles removed, 15 minutes removed, Sunday control the default.
  assert.doesNotMatch(html, /data-style-pick/);
  assert.doesNotMatch(html, /data-preset="15,0"/);
  assert.doesNotMatch(html, /data-minutes="15"/);
  assert.match(html, /data-preset="10,3" aria-pressed="true"/);
});

test('chess-clock: named players, presets and resume', () => {
  // The Sunday format is one tile.
  assert.match(html, /data-preset="10,3"/);
  // Setup fields are removed; legacy saved names remain readable.
  assert.doesNotMatch(html, /id="name-p[12]"/);
  assert.match(html, /settings.p1name/);
  assert.match(html, /settings.p2name/);
  // The paused sheet offers a real resume and a labelled close.
  assert.match(html, /id="sheet-resume"/);
  assert.match(html, /id="sheet-close" type="button" aria-label="Close settings">\s*<svg[^>]*aria-hidden="true"[^>]*><path[^>]*\/><\/svg>\s*<\/button>/);
});
