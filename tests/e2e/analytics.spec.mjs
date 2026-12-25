import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

// Fail closed: no check in this suite may send a real enquiry. Every page gets
// a network-level abort for the live form endpoint before anything else runs.
test.beforeEach(async ({ page }) => {
  await page.route('**/formspree.io/**', route => route.abort());
});
const source = readFileSync('assets/js/analytics.js', 'utf8');
const pages = ['/', '/experience/', '/contact/', '/privacy/'];

for (const path of pages) {
  test(`consent defaults off, rejects and persists on ${path}`, async ({ page }) => {
    const requests = [];
    page.on('request', req => { if (/google-analytics|googletagmanager/.test(req.url())) requests.push(req.url()); });
    await page.goto(path);
    await expect(page.locator('[data-cookie-choice="essential"]')).toBeVisible();
    expect(requests).toEqual([]);
    await page.locator('[data-cookie-choice="essential"]').click();
    await page.reload();
    await expect(page.locator('#cookie-consent-panel')).toBeHidden();
    expect(requests).toEqual([]);
    await expect(page.locator('footer a[href$="privacy/"]')).toBeVisible();
  });
}

test('preview acceptance does not pollute real analytics; preferences reopen and withdraw', async ({ page }) => {
  await page.goto('/privacy/');
  await page.locator('[data-cookie-choice="analytics"]').click();
  await expect(page.locator('[data-google-analytics]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Cookie preferences', exact: true }).click();
  await expect(page.locator('[data-cookie-choice="analytics"]')).toBeFocused();
  await page.locator('[data-cookie-choice="essential"]').click();
  await expect(page.getByRole('button', { name: 'Cookie preferences', exact: true })).toBeFocused();
  expect(await page.evaluate(() => localStorage.getItem('websites-by-nick-cookie-preferences'))).toBe('essential');
});

test('concept privacy source also has the named settings icon and preserves consent focus', async ({ page }) => {
  await page.route(/googletagmanager|google-analytics/, route => route.abort());
  await page.setViewportSize({ width: 320, height: 700 });
  await page.addInitScript(() => localStorage.setItem('websites-by-nick-cookie-preferences', 'essential'));
  await page.goto('/homepage-concepts/privacy/');
  await expect(page).toHaveURL(/\/homepage-concepts\/privacy\/$/);
  const prefs = page.getByRole('button', { name: 'Cookie preferences', exact: true });
  await expect(prefs.locator('.cookie-cta-icon')).toBeVisible();
  await expect(prefs.locator('.cookie-cta-icon')).toHaveAttribute('aria-hidden', 'true');
  await prefs.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Allow analytics', exact: true })).toBeFocused();
  await page.getByRole('button', { name: 'Reject analytics', exact: true }).click();
  await expect(prefs).toBeFocused();
});

test('blocked storage still permits an in-page choice', async ({ page }) => {
  await page.addInitScript(() => { Storage.prototype.getItem = Storage.prototype.setItem = function () { throw Error('blocked'); }; });
  await page.goto('/');
  await page.locator('[data-cookie-choice="analytics"]').click();
  await expect(page.locator('#cookie-consent-panel')).toBeVisible();
  await expect(page.locator('#cookie-save-warning')).toContainText('could not save your Allow analytics choice');
  await expect(page.locator('#cookie-save-warning')).toContainText('Analytics stays off on this preview');
  await expect(page.locator('[data-google-analytics]')).toHaveCount(0);
});

test('production loader configures only this stream after consent and unloads on withdrawal', async ({ page }) => {
  // Isolated, intercepted production origin: no real Google traffic or page hits.
  await page.route('https://websitesbynick.co.uk/**', async route => {
    if (route.request().url().endsWith('analytics.js')) return route.fulfill({ contentType: 'text/javascript', body: source });
    return route.fulfill({ contentType: 'text/html', body: '<button data-cookie-preferences>Cookie preferences</button><script defer src="/assets/js/analytics.js" data-measurement-id="G-TESTONLY123"></script>' });
  });
  const requests = [];
  await page.route('https://www.googletagmanager.com/**', route => { requests.push(route.request().url()); return route.fulfill({ body: '' }); });
  await page.goto('https://websitesbynick.co.uk/?email=private#secret');
  expect(requests).toHaveLength(0);
  await page.locator('[data-cookie-choice="analytics"]').click();
  await expect.poll(() => requests.length).toBe(1);
  const queue = await page.evaluate(() => window.dataLayer.map(args => Array.from(args)));
  expect(queue[0][2]).toMatchObject({ analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  expect(queue[2]).toEqual(['config', 'G-TESTONLY123', { allow_google_signals: false, allow_ad_personalization_signals: false, page_location: 'https://websitesbynick.co.uk/', page_referrer: '' }]);
  await page.evaluate(() => { document.cookie = '_ga=test; path=/'; document.cookie = '_ga_TESTONLY123=test; path=/'; });
  await page.getByRole('button', { name: 'Cookie preferences', exact: true }).click();
  const reloaded = page.waitForEvent('load');
  await page.locator('[data-cookie-choice="essential"]').click();
  await reloaded;
  await expect(page.locator('#cookie-consent-panel')).toBeHidden();
  expect(await page.evaluate(() => window.dataLayer === undefined && window.gtag === undefined)).toBe(true);
  expect(await page.evaluate(() => document.cookie)).not.toContain('_ga');
  expect(requests).toHaveLength(1);
  await page.reload();
  expect(requests).toHaveLength(1);
  await page.getByRole('button', { name: 'Cookie preferences', exact: true }).click();
  await page.locator('[data-cookie-choice="analytics"]').click();
  await expect.poll(() => requests.length).toBe(2);
  await page.evaluate(() => { Storage.prototype.setItem = function () { throw Error('writes now blocked'); }; });
  let navigated = false;
  page.on('framenavigated', () => { navigated = true; });
  await page.getByRole('button', { name: 'Cookie preferences', exact: true }).click();
  await page.locator('[data-cookie-choice="essential"]').click();
  expect(await page.evaluate(() => window['ga-disable-G-TESTONLY123'])).toBe(true);
  expect(navigated).toBe(false);
  const queueLength = await page.evaluate(() => window.dataLayer.length);
  await page.getByRole('button', { name: 'Cookie preferences', exact: true }).click();
  await page.locator('[data-cookie-choice="analytics"]').click();
  expect(await page.evaluate(() => window['ga-disable-G-TESTONLY123'])).toBe(false);
  await expect(page.locator('#cookie-consent-panel')).toBeVisible();
  await expect(page.locator('#cookie-save-warning')).toContainText('Analytics is allowed for this page only');
  await expect(page.locator('[data-google-analytics]')).toHaveCount(1);
  expect(await page.evaluate(() => window.dataLayer.length)).toBe(queueLength);
  expect(requests).toHaveLength(2);
  expect(navigated).toBe(false);
});

test('invalid saved values do not grant consent', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('websites-by-nick-cookie-preferences', 'invalid'));
  await page.goto('/');
  await expect(page.locator('#cookie-consent-panel')).toBeVisible();
  await expect(page.locator('[data-google-analytics]')).toHaveCount(0);
});

for (const theme of ['light', 'dark']) test(`consent contrast and enlarged-text reachability in ${theme}`, async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.addInitScript(t => localStorage.setItem('nick-theme', t), theme);
  await page.goto('/privacy/');
  const allow = page.getByRole('button', { name: 'Allow analytics', exact: true });
  const reject = page.getByRole('button', { name: 'Reject analytics', exact: true });
  const settings = page.getByRole('button', { name: 'Cookie preferences', exact: true });
  const contrast = await allow.evaluate(el => {
    const lum = c => { const rgb = c.match(/[\d.]+/g).slice(0, 3).map(Number).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722; };
    const s = getComputedStyle(el), a = lum(s.color), b = lum(s.backgroundColor);
    return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  });
  expect(contrast).toBeGreaterThanOrEqual(4.5);
  await page.evaluate(() => {
    const elements = [...document.querySelectorAll('body *')];
    const sizes = elements.map(el => parseFloat(getComputedStyle(el).fontSize));
    elements.forEach((el, i) => { el.style.fontSize = sizes[i] * 2 + 'px'; });
  });
  const buttonPaint = el => {
    const { backgroundColor, color, borderColor, fontWeight } = getComputedStyle(el);
    const { width, height } = el.getBoundingClientRect();
    return { backgroundColor, color, borderColor, fontWeight, width, height };
  };
  expect(await allow.evaluate(buttonPaint)).toEqual(await reject.evaluate(buttonPaint));
  for (const control of [allow, reject, settings]) {
    const icon = control.locator('.cta-end svg');
    await expect(icon).toBeVisible();
    await expect(icon).toHaveAttribute('aria-hidden', 'true');
    const contained = await control.evaluate(el => {
      const labelTail = el.querySelector('.cta-end');
      const icon = labelTail.querySelector('svg').getBoundingClientRect();
      const button = el.getBoundingClientRect();
      return { whiteSpace: getComputedStyle(labelTail).whiteSpace, inlineStart: icon.left - button.left, inlineEnd: button.right - icon.right, blockStart: icon.top - button.top, blockEnd: button.bottom - icon.bottom };
    });
    expect(contained.whiteSpace).toBe('nowrap');
    for (const [edge, inset] of Object.entries(contained).filter(([edge]) => edge !== 'whiteSpace')) {
      expect(inset, `${await control.textContent()}: ${edge}`).toBeGreaterThanOrEqual(0);
    }
  }
  await reject.scrollIntoViewIfNeeded();
  await expect(reject).toBeVisible();
  const bounds = await reject.boundingBox();
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(320);
  await reject.click();
  await expect(page.locator('#cookie-consent-panel')).toBeHidden();
});


test('readable but unwritable storage cannot restore a stale Allow', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('websites-by-nick-cookie-preferences', 'analytics');
    Storage.prototype.setItem = function () { throw Error('writes blocked'); };
  });
  await page.goto('/privacy/');
  await expect(page.locator('#cookie-consent-panel')).toBeVisible();
  await expect(page.locator('[data-google-analytics]')).toHaveCount(0);
  await page.locator('[data-cookie-choice="essential"]').click();
  await page.reload();
  await expect(page.locator('#cookie-consent-panel')).toBeVisible();
  await expect(page.locator('[data-google-analytics]')).toHaveCount(0);
});


test('withdrawal in another tab unloads an active tag in this tab', async ({ page, context }) => {
  await context.route('https://websitesbynick.co.uk/**', route => {
    if (route.request().url().endsWith('analytics.js')) return route.fulfill({ contentType: 'text/javascript', body: source });
    return route.fulfill({ contentType: 'text/html', body: '<button data-cookie-preferences>Cookie preferences</button><script defer src="/assets/js/analytics.js" data-measurement-id="G-TESTONLY123"></script>' });
  });
  await context.route('https://www.googletagmanager.com/**', route => route.fulfill({ body: '' }));
  await page.goto('https://websitesbynick.co.uk/');
  await page.locator('[data-cookie-choice="analytics"]').click();
  const other = await context.newPage();
  await other.goto('https://websitesbynick.co.uk/');
  expect(await other.evaluate(() => typeof window.gtag)).toBe('function');
  await page.getByRole('button', { name: 'Cookie preferences', exact: true }).click();
  const unloaded = other.waitForEvent('load');
  await page.locator('[data-cookie-choice="essential"]').click();
  await unloaded;
  expect(await other.evaluate(() => window.gtag === undefined)).toBe(true);
  expect(await other.evaluate(() => localStorage.getItem('websites-by-nick-cookie-preferences'))).toBe('essential');
  await expect(other.locator('[data-google-analytics]')).toHaveCount(0);
  await other.close();
});

for (const theme of ['light', 'dark']) test(`privacy preference label has contrast in every state in ${theme}`, async ({ page }) => {
  await page.addInitScript(t => { localStorage.setItem('nick-theme', t); localStorage.setItem('websites-by-nick-cookie-preferences', 'essential'); }, theme);
  await page.goto('/privacy/');
  const button = page.locator('[data-cookie-preferences]');
  await expect(button).toHaveText('Cookie preferences');
  await button.scrollIntoViewIfNeeded();
  for (const state of ['default', 'hover', 'focus']) {
    if (state === 'hover') await button.hover();
    if (state === 'focus') { await page.mouse.move(0, 0); await button.focus(); }
    // Sample after the existing colour transition finishes.
    await page.waitForTimeout(300);
    const contrast = await button.evaluate(el => {
      const lum = c => { const rgb = c.match(/[\d.]+/g).slice(0, 3).map(Number).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722; };
      const s = getComputedStyle(el), a = lum(s.color), b = lum(s.backgroundColor);
      return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    });
    expect(contrast, state).toBeGreaterThanOrEqual(4.5);
  }
  await button.click();
  await expect(page.locator('#cookie-consent-panel')).toBeVisible();
});

test('mobile consent is compact with both choices immediately visible', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const panel = await page.locator('#cookie-consent-panel').boundingBox();
  expect(panel.height).toBeLessThan(211);
  for (const choice of ['analytics', 'essential']) {
    const button = await page.locator(`[data-cookie-choice="${choice}"]`).boundingBox();
    expect(button.height).toBeGreaterThanOrEqual(44);
    expect(button.y).toBeGreaterThanOrEqual(panel.y);
    expect(button.y + button.height).toBeLessThanOrEqual(844);
    expect(button.x).toBeGreaterThanOrEqual(0);
    expect(button.x + button.width).toBeLessThanOrEqual(390);
  }
});

test('desktop consent uses a compact bottom-corner card', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const card = await page.locator('#cookie-consent-panel').boundingBox();
  expect(card.width).toBeLessThanOrEqual(420);
  expect(card.x).toBeGreaterThan(950);
  expect(card.x + card.width).toBeLessThanOrEqual(1440);
  expect(card.height).toBeLessThan(220);
  for (const choice of ['analytics', 'essential']) {
    const button = await page.locator(`[data-cookie-choice="${choice}"]`).boundingBox();
    expect(button.height).toBeGreaterThanOrEqual(44);
    expect(button.y + button.height).toBeLessThan(900);
  }
});

test('failed withdrawal cannot restore a stale Allow after storage recovers', async ({ page }) => {
  await page.route('https://websitesbynick.co.uk/**', route => route.fulfill({ contentType: route.request().url().endsWith('.js') ? 'text/javascript' : 'text/html', body: route.request().url().endsWith('.js') ? source : '<button data-cookie-preferences>Cookie preferences</button><script defer src="/assets/js/analytics.js" data-measurement-id="G-TESTONLY123"></script>' }));
  let requests = 0;
  await page.route('https://www.googletagmanager.com/**', route => { requests++; return route.fulfill({ body: '' }); });
  await page.goto('https://websitesbynick.co.uk/');
  await page.locator('[data-cookie-choice="analytics"]').click();
  await expect.poll(() => requests).toBe(1);
  await page.evaluate(() => { Storage.prototype.setItem = Storage.prototype.removeItem = function () { throw Error('blocked writes'); }; });
  await page.getByRole('button', { name: 'Cookie preferences' }).click();
  await page.locator('[data-cookie-choice="essential"]').click();
  await expect(page.getByRole('status')).toContainText('could not save');
  await page.reload();
  await expect(page.locator('[data-google-analytics]')).toHaveCount(0);
  expect(requests).toBe(1);
  await page.getByRole('button', { name: 'Cookie preferences' }).click();
  await page.locator('[data-cookie-choice="analytics"]').click();
  await expect.poll(() => requests).toBe(2);
});

test('failed withdrawal reaches an already opted-in tab without a storage event', async ({ context, page }) => {
  await context.route('https://websitesbynick.co.uk/**', route => route.fulfill({ contentType: route.request().url().endsWith('.js') ? 'text/javascript' : 'text/html', body: route.request().url().endsWith('.js') ? source : '<button data-cookie-preferences>Cookie preferences</button><script defer src="/assets/js/analytics.js" data-measurement-id="G-TESTONLY123"></script>' }));
  await context.route('https://www.googletagmanager.com/**', route => route.fulfill({ body: '' }));
  await page.goto('https://websitesbynick.co.uk/');
  await page.locator('[data-cookie-choice="analytics"]').click();
  const other = await context.newPage();
  await other.goto('https://websitesbynick.co.uk/');
  await expect(other.locator('[data-google-analytics]')).toHaveCount(1);
  await page.evaluate(() => { Storage.prototype.setItem = Storage.prototype.removeItem = function () { throw Error('blocked writes'); }; });
  await page.getByRole('button', { name: 'Cookie preferences' }).click();
  await page.locator('[data-cookie-choice="essential"]').click();
  await expect(other.locator('[data-google-analytics]')).toHaveCount(0);
  await other.close();
});

test('storage removal preserves rejection when tab messaging and cookies are unavailable', async ({ context, page }) => {
  await context.addInitScript(() => { window.BroadcastChannel = undefined; Object.defineProperty(document, 'cookie', { get() { return ''; }, set() {} }); });
  await context.route('https://websitesbynick.co.uk/**', route => route.fulfill({ contentType: route.request().url().endsWith('.js') ? 'text/javascript' : 'text/html', body: route.request().url().endsWith('.js') ? source : '<button data-cookie-preferences>Cookie preferences</button><script defer src="/assets/js/analytics.js" data-measurement-id="G-TESTONLY123"></script>' }));
  await context.route('https://www.googletagmanager.com/**', route => route.fulfill({ body: '' }));
  await page.goto('https://websitesbynick.co.uk/');
  await page.locator('[data-cookie-choice="analytics"]').click();
  const other = await context.newPage();
  await other.goto('https://websitesbynick.co.uk/');
  await expect(other.locator('[data-google-analytics]')).toHaveCount(1);
  const reloaded = other.waitForEvent('load');
  await page.evaluate(() => localStorage.removeItem('websites-by-nick-cookie-preferences'));
  await reloaded;
  await expect(other.locator('#cookie-consent-panel')).toBeHidden();
  expect(await other.evaluate(() => localStorage.getItem('websites-by-nick-cookie-preferences'))).toBe('essential');
  await expect(other.locator('[data-google-analytics]')).toHaveCount(0);
  await other.close();
});

test('unsaved Allow cannot revive an older saved Allow after failed withdrawal and recovery',async({page})=>{
 await page.route('https://websitesbynick.co.uk/**',route=>route.fulfill({contentType:route.request().url().endsWith('analytics.js')?'text/javascript':'text/html',body:route.request().url().endsWith('analytics.js')?source:'<button data-cookie-preferences>Cookie preferences</button><script defer src="/assets/js/analytics.js" data-measurement-id="G-TESTONLY123"></script>'}));
 const requests=[];await page.route('https://www.googletagmanager.com/**',r=>{requests.push(r.request().url());return r.fulfill({body:''})});
 await page.goto('https://websitesbynick.co.uk/');await page.locator('[data-cookie-choice="analytics"]').click();await expect.poll(()=>requests.length).toBe(1);
 await page.evaluate(()=>{window.restoreStores={set:Storage.prototype.setItem,remove:Storage.prototype.removeItem};Storage.prototype.setItem=function(k,v){if(this===localStorage)throw Error('blocked');return window.restoreStores.set.call(this,k,v)};Storage.prototype.removeItem=function(k){if(this===localStorage)throw Error('blocked');return window.restoreStores.remove.call(this,k)}});
 await page.getByRole('button',{name:'Cookie preferences',exact:true}).click();await page.locator('[data-cookie-choice="essential"]').click();await page.locator('[data-cookie-choice="analytics"]').click();await expect(page.locator('#cookie-save-warning')).toContainText('page only');await page.locator('#cookie-warning-dismiss').click();await expect(page.locator('#cookie-consent-panel')).toBeHidden();
 expect(await page.evaluate(()=>window['ga-disable-G-TESTONLY123'])).toBe(false);
 await page.evaluate(()=>{Storage.prototype.setItem=window.restoreStores.set;Storage.prototype.removeItem=window.restoreStores.remove});await page.reload();expect(requests).toHaveLength(1);await expect(page.locator('[data-google-analytics]')).toHaveCount(0);
});

for (const reopened of [false,true]) for(const choice of ['analytics','essential']) {
 test(`unsaved ${choice} warning restores visible focus (${reopened?'reopened':'initial'})`,async({page})=>{
  await page.goto('/privacy/');
  const control=page.getByRole('button',{name:'Cookie preferences',exact:true});
  if(reopened){await page.locator('[data-cookie-choice="essential"]').click();await control.click()}
  await page.evaluate(()=>{Storage.prototype.setItem=Storage.prototype.removeItem=function(){throw Error('blocked writes')}});
  await page.locator(`[data-cookie-choice="${choice}"]`).focus();await page.keyboard.press('Enter');
  await expect(page.locator('#cookie-consent-panel')).toBeVisible();
  await expect(page.locator('#cookie-save-warning')).toHaveAttribute('role','status');
  expect(await page.evaluate(()=>document.querySelector('#cookie-consent-panel').contains(document.activeElement))).toBe(true);
  const dismiss=page.getByRole('button',{name:'Dismiss warning',exact:true});await expect(dismiss).toBeFocused();await page.keyboard.press('Enter');
  await expect(page.locator('#cookie-consent-panel')).toBeHidden();await expect(control).toBeFocused();
 });
}

test('failed Allow alone records rejection despite an older saved Allow and no earlier rejection',async({page})=>{
 await page.route('https://websitesbynick.co.uk/**',route=>route.fulfill({contentType:route.request().url().endsWith('analytics.js')?'text/javascript':'text/html',body:route.request().url().endsWith('analytics.js')?source:'<button data-cookie-preferences>Cookie preferences</button><script defer src="/assets/js/analytics.js" data-measurement-id="G-TESTONLY123"></script>'}));
 const requests=[];await page.route('https://www.googletagmanager.com/**',r=>{requests.push(r.request().url());return r.fulfill({body:''})});
 await page.goto('https://websitesbynick.co.uk/');await page.locator('[data-cookie-choice="analytics"]').click();await expect.poll(()=>requests.length).toBe(1);
 expect(await page.evaluate(()=>sessionStorage.getItem('websites-by-nick-cookie-preferences'))).toBeNull();expect(await page.evaluate(()=>document.cookie)).not.toContain('analytics-rejected');
 // Keep session storage working but fail both ways to change the old local Allow.
 await page.evaluate(()=>{const set=Storage.prototype.setItem,remove=Storage.prototype.removeItem;Storage.prototype.setItem=function(k,v){if(this===localStorage)throw Error('blocked');return set.call(this,k,v)};Storage.prototype.removeItem=function(k){if(this===localStorage)throw Error('blocked');return remove.call(this,k)}});
 await page.getByRole('button',{name:'Cookie preferences',exact:true}).click();await page.locator('[data-cookie-choice="analytics"]').click();await expect(page.locator('#cookie-save-warning')).toContainText('page only');
 expect(await page.evaluate(()=>localStorage.getItem('websites-by-nick-cookie-preferences'))).toBe('analytics');expect(await page.evaluate(()=>sessionStorage.getItem('websites-by-nick-cookie-preferences'))).toBe('essential');expect(await page.evaluate(()=>document.cookie)).toContain('analytics-rejected=1');
 const before=requests.length;await page.reload();await expect(page.locator('[data-google-analytics]')).toHaveCount(0);expect(requests).toHaveLength(before);
 expect(await page.evaluate(()=>localStorage.getItem('websites-by-nick-cookie-preferences'))).toBe('analytics');
 await page.evaluate(()=>sessionStorage.removeItem('websites-by-nick-cookie-preferences'));await page.reload();await expect(page.locator('[data-google-analytics]')).toHaveCount(0);expect(requests).toHaveLength(before);
});


test('homepage decorative arrows are absent from link names',async({page})=>{
 await page.goto('/homepage-concepts/');
 const hero=page.locator('.hero-bottom a.cta'),contact=page.locator('.work-contact a.cta');
 await expect(hero).toHaveAttribute('href','#work');
 await expect(hero.locator('span')).toHaveText('↓');
 await expect(hero.locator('span')).toHaveAttribute('aria-hidden','true');
 await expect(hero).toHaveAccessibleName('See the work');
 await expect(page.getByRole('link',{name:'See the work',exact:true})).toHaveCount(1);
 await expect(contact).toHaveAttribute('href','/homepage-concepts/contact/');
 await expect(contact.locator('span')).toHaveText('↗');
 await expect(contact.locator('span')).toHaveAttribute('aria-hidden','true');
 await expect(contact).toHaveAccessibleName("Let's make yours");
 await expect(page.getByRole('link',{name:"Let's make yours",exact:true})).toHaveCount(1);
 await expect(page.locator('a[href="/homepage-concepts/experience/"] span')).toHaveText('↗');
 await expect(page.getByRole('link',{name:'A little about me',exact:true})).toHaveCount(1);
});

for (const route of ['/', '/contact/']) {
 test(`unsaved Allow warning restores main navigation focus on ${route}`,async({page})=>{
  await page.goto(route);
  await page.evaluate(()=>{Storage.prototype.setItem=Storage.prototype.removeItem=function(){throw Error('blocked writes')}});
  await page.locator('[data-cookie-choice="analytics"]').click();
  const dismiss=page.getByRole('button',{name:'Dismiss warning',exact:true});await dismiss.focus();await page.keyboard.press('Enter');
  await expect(page.locator('#cookie-consent-panel')).toBeHidden();
  await expect(page.locator('header .wordmark')).toBeFocused();
 });
}

test('successful Reject clears old save warning when preferences reopen',async({page})=>{
 await page.goto('/privacy/');await page.evaluate(()=>{window.realSet=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('blocked')}});
 await page.locator('[data-cookie-choice="analytics"]').click();await expect(page.locator('#cookie-save-warning')).toBeVisible();
 await page.evaluate(()=>Storage.prototype.setItem=window.realSet);await page.locator('[data-cookie-choice="essential"]').click();await page.getByRole('button',{name:'Cookie preferences',exact:true}).click();
 await expect(page.locator('#cookie-save-warning')).toHaveCount(0);await expect(page.locator('#cookie-warning-dismiss')).toHaveCount(0);
});

for(const signal of['broadcast','storage'])test(`background ${signal} withdrawal never steals input focus after unsaved Allow`,async({page,context})=>{
 await context.route('https://websitesbynick.co.uk/**',route=>route.request().url().endsWith('analytics.js')?route.fulfill({contentType:'text/javascript',body:source}):route.fulfill({contentType:'text/html',body:'<input aria-label="Your message"><script defer src="/assets/js/analytics.js" data-measurement-id="G-TESTONLY123"></script>'}));
 await context.route('https://www.googletagmanager.com/**',route=>route.fulfill({body:''}));
 await page.addInitScript(()=>{Storage.prototype.setItem=Storage.prototype.removeItem=function(){throw Error('blocked')};Object.defineProperty(document,'cookie',{get:()=>'',set:()=>{}});const Native=window.BroadcastChannel;window.BroadcastChannel=class extends Native{constructor(name){super(name);window.testConsentChannel=this}}});
 await page.goto('https://websitesbynick.co.uk/');await page.locator('[data-cookie-choice="analytics"]').click();await expect(page.locator('[data-google-analytics]')).toHaveCount(1);await expect(page.locator('#cookie-warning-dismiss')).toBeFocused();await page.locator('#cookie-warning-dismiss').click();const input=page.getByRole('textbox',{name:'Your message'});await input.focus();await page.evaluate(signal=>{if(signal==='broadcast')window.testConsentChannel.onmessage({data:'essential'});else window.dispatchEvent(new StorageEvent('storage',{key:'websites-by-nick-cookie-preferences',newValue:'essential',storageArea:localStorage}))},signal);await expect(page.locator('#cookie-save-warning')).toBeVisible();await expect(input).toBeFocused();expect(await page.evaluate(()=>window['ga-disable-G-TESTONLY123'])).toBe(true);
});

for (const [surface, path] of [['site', '/privacy/'], ['concept', '/homepage-concepts/privacy/']]) {
  for (const theme of ['dark', 'light']) {
    test(`${surface} presents both consent choices before scrolling at 320x568/200% in ${theme}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width: 320, height: 568 });
      await page.emulateMedia({ colorScheme: theme });
      await page.addInitScript(t => localStorage.setItem('nick-theme', t), theme);
      await page.goto(path);
      const banner = page.locator('#cookie-consent-panel');
      await expect(banner).toBeVisible();
      await banner.evaluate(async el => {
        await document.fonts.ready;
        const elements = [el, ...el.querySelectorAll('*')];
        const sizes = elements.map(node => parseFloat(getComputedStyle(node).fontSize));
        elements.forEach((node, i) => { node.style.fontSize = `${sizes[i] * 2}px`; });
      });
      const view = await banner.evaluate(el => {
        const panel = el.getBoundingClientRect();
        const buttons = Array.from(el.querySelectorAll('[data-cookie-choice]'), button => {
          const box = button.getBoundingClientRect();
          const label = button.firstElementChild;
          const labelHeight = label.getBoundingClientRect().height;
          const lineHeight = parseFloat(getComputedStyle(label).lineHeight);
          return { width: box.width, height: box.height, top: box.top, bottom: box.bottom, oneLine: labelHeight < 1.5 * lineHeight };
        });
        return { top: Math.max(0, panel.top), bottom: Math.min(innerHeight, panel.bottom), scrollTop: el.scrollTop, buttons };
      });
      await page.screenshot({ path: testInfo.outputPath(`${surface}-${theme}-short-consent.png`) });
      const [allow, reject] = view.buttons;
      expect(view.scrollTop).toBe(0);
      expect(allow.bottom).toBeLessThan(reject.top);
      expect([allow.width, allow.height]).toEqual([reject.width, reject.height]);
      for (const button of view.buttons) {
        expect(button.oneLine).toBe(true);
        expect(button.top).toBeGreaterThan(view.top);
        expect(button.bottom).toBeLessThan(view.bottom);
      }
    });
  }
}
