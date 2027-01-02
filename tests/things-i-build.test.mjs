// Content checks for the "Things I build" strand on the homepage and the
// see-all page. Dependency-free: node --test tests/things-i-build.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const home = readFileSync(resolve(root, 'index.html'), 'utf8');
const all = readFileSync(resolve(root, 'things-i-build/index.html'), 'utf8');

const LINKS = [
  'https://nye-2026-quiz.websitesbynick.co.uk/',
  'https://nye-2026.websitesbynick.co.uk/',
  '/chess-clock/'
];

test('strand: comes after the client projects and outside the sticky work section', () => {
  const workStart = home.indexOf('<section id="work"');
  const workEnd = home.indexOf('</section>', workStart);
  const band = home.indexOf('<div class="things-band">');
  const contact = home.indexOf('<div class="work-contact">');
  assert.ok(home.indexOf('project-portal') < band, 'the strand comes after the client cards');
  assert.ok(band > workEnd, 'the strand sits outside the work section, so the sticky cards cannot paint over it');
  assert.ok(band < contact, 'the strand comes before the closing call to action');
  // The sticky stack is the reason it moved: every project card is sticky at 901px and up.
  assert.match(readFileSync(resolve(root, 'homepage-concepts/motion.css'), 'utf8'), /body\.scrub-stacked \.project \{\s*position: sticky/);
});

test('strand: the chess clock opens in the same tab', () => {
  assert.match(home, /<a class="thing" href="\/chess-clock\/">/);
  assert.match(all, /<a class="thing" href="\/chess-clock\/">/);
});

test('strand: three builds, each linked, with a kind and a name', () => {
  for (const href of LINKS) assert.ok(home.includes(`href="${href}"`), href);
  assert.equal((home.match(/<a class="thing" /g) || []).length, 3);
  assert.equal((home.match(/class="thing-kind"/g) || []).length, 3);
  assert.equal((home.match(/class="thing-name"/g) || []).length, 3);
});

test('strand: the client projects are untouched and still come first', () => {
  assert.equal((home.match(/<a\s+class="project(?:\s[^"]*)?"/g) || []).length, 4);
});

test('strand: copy is work, not a side project', () => {
  assert.match(home, /<h3 id="things-title">Things I build<\/h3>/);
  assert.doesNotMatch(home, /own work|not client work|for the fun of it|side project/i);
  assert.match(home, /See everything I build/);
  assert.doesNotMatch(home, /See all \d+ things/, 'no count that a short list makes untrue');
});

test('strand: every picture exists and is described', () => {
  const shots = [...home.matchAll(/<img[^>]+src="(\/assets\/images\/work\/[^"]+)"[^>]*alt="([^"]*)"/g)];
  const mine = shots.filter((m) => /things-quiz|things-party|things-chess-clock/.test(m[1]));
  assert.equal(mine.length, 3);
  for (const [, src, alt] of mine) {
    assert.ok(existsSync(resolve(root, src.slice(1))), src);
    assert.ok(alt.length > 20, src);
  }
});

test('see-all page: canonical, three builds, filter chips without JavaScript', () => {
  assert.match(all, /<link rel="canonical" href="https:\/\/websitesbynick\.co\.uk\/things-i-build\/" \/>/);
  assert.match(all, /<h1 class="pg-enter">Things I <em>build\.<\/em><\/h1>/);
  assert.equal((all.match(/<a class="thing" /g) || []).length, 3);
  for (const href of LINKS) assert.ok(all.includes(`href="${href}"`), href);
  assert.equal((all.match(/class="things-filters"/g) || []).length, 1);
  // Without JavaScript every card shows: the chips are plain links.
  assert.equal((all.match(/data-kind="(web|tool)"/g) || []).length >= 3, true);
});

test('see-all page: reaches the strand from the homepage and back', () => {
  assert.match(home, /href="\/things-i-build\/"/);
  assert.match(all, /href="\/"/);
});
