import {test,expect} from '@playwright/test';
for(const width of[320,390,768,1024,1440])for(const theme of['dark','light'])test(`homepage screenshot frames ${width} ${theme}`,async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width,height:1000});await page.addInitScript(t=>localStorage.setItem('nick-theme',t),theme);await page.goto('/');
 const cards=page.locator('.work .project');await expect(cards).toHaveCount(4);
 for(const card of await cards.all()){
  await card.scrollIntoViewIfNeeded();const box=await card.evaluate(e=>{const c=getComputedStyle(e);return{inset:parseFloat(c.paddingLeft)+parseFloat(c.borderLeftWidth),gap:parseFloat(c.paddingRight)+parseFloat(c.borderRightWidth),ratio:e.querySelector('.project-image')?getComputedStyle(e.querySelector('.project-image')).aspectRatio:null}});
  // Every card shows one whole screenshot that fills its frame: no crop offsets, no slices.
  {const shots=await card.locator('.project-image img').evaluateAll(es=>es.filter(e=>getComputedStyle(e).display!=='none'&&!/phone/.test(e.className)).map(e=>({cls:e.className,width:e.getBoundingClientRect().width,frame:e.parentElement.clientWidth,marginLeft:parseFloat(getComputedStyle(e).marginLeft)})));expect(shots.length).toBeGreaterThan(0);for(const shot of shots){expect(Math.abs(shot.width/shot.frame-1),`${shot.cls} is ${Math.round(shot.width)} wide in a ${shot.frame} frame`).toBeLessThan(0.02);expect(Math.abs(shot.marginLeft),`${shot.cls} is shifted by ${shot.marginLeft}px`).toBeLessThan(1)}}
  // A phone sits inside the frame it belongs to: it cannot hang outside the
  // picture box or slide over the far edge, and it stays a phone's shape.
  {const phones=await card.locator('.project-image img').evaluateAll(es=>es.filter(e=>/phone/.test(e.className)&&getComputedStyle(e).display!=='none').map(e=>{const r=e.getBoundingClientRect();const f=e.parentElement.getBoundingClientRect();return {cls:e.className,left:r.left-f.left,top:r.top-f.top,right:f.right-r.right,bottom:f.bottom-r.bottom,w:r.width,h:r.height}}));
   for(const ph of phones){
     expect(ph.left,`${ph.cls} starts ${Math.round(ph.left)}px left of its frame`).toBeGreaterThanOrEqual(-1);
     expect(ph.top,`${ph.cls} starts ${Math.round(ph.top)}px above its frame`).toBeGreaterThanOrEqual(-1);
     expect(ph.right,`${ph.cls} runs ${Math.round(ph.right)}px past the right edge`).toBeGreaterThanOrEqual(-1);
     expect(ph.bottom,`${ph.cls} runs ${Math.round(ph.bottom)}px past the bottom edge`).toBeGreaterThanOrEqual(-1);
     expect(ph.w/ph.h,`${ph.cls} is ${Math.round(ph.w)}x${Math.round(ph.h)}, not a phone's shape`).toBeGreaterThan(0.35);
     expect(ph.w/ph.h).toBeLessThan(0.75);
   }}
  if(await card.evaluate(e=>e.classList.contains('project-cmp'))){await page.emulateMedia({reducedMotion:'no-preference'});await card.hover();await expect(card.locator('.project-image img').first()).toHaveCSS('transform','none');const bounds=await card.locator('.project-image').evaluate(e=>{const r=e.getBoundingClientRect();return[...e.querySelectorAll('img')].filter(x=>getComputedStyle(x).display!=='none').map(x=>{const b=x.getBoundingClientRect();return{left:b.left-r.left,top:b.top-r.top,right:r.right-b.right,bottom:r.bottom-b.bottom}})});for(const b of bounds)for(const v of Object.values(b))expect(v).toBeGreaterThanOrEqual(-1)}
  expect(box.inset).toBe(width<=900?7:9);expect(box.gap).toBe(width<=900?7:9);if(await card.evaluate(e=>e.classList.contains('project-portal'))){await expect(card.locator('.project-image img:visible').first()).toBeVisible();await expect(card).toHaveAttribute('href','https://nickcaplan.github.io/colourstrings-portal-guide/');await expect(card).toContainText('Music School Portal');const arrow=card.locator('.project-title > span[aria-hidden="true"]');await expect(arrow).toBeVisible();await expect(arrow).toHaveText('↗');const h=await card.locator('h3').boundingBox(),k=await card.locator('.project-title p').boundingBox(),a=await arrow.boundingBox();expect(a.x).toBeGreaterThanOrEqual(h.x+h.width);expect(a.y+a.height/2).toBeLessThan(h.y+h.height);expect(a.y+a.height/2).toBeGreaterThan(k.y)}else {const expected=card.evaluate;const cls=await card.evaluate(e=>e.className);// Compass is one whole screen in the 1280x713 frame it was captured in, so it keeps that ratio at every width.
const want=cls.includes('project-sam')?'922 / 577':cls.includes('project-foa')?'922 / 577':cls.includes('project-cmp')?'922 / 577':cls.includes('project-portal')?'922 / 577':null;if(want)expect(box.ratio,`${cls} frame ratio`).toBe(want);else expect(box.ratio).toBe('auto');}
 }
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
});
