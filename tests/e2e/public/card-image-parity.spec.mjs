// Every work card must deliver the picture it is meant to, in both themes.
// This is the check that catches a card image captured from a broken page, or
// swapped for the other theme's picture: the file loads, the card looks fine at
// a glance, and the picture inside it is wrong.
//
// It compares the image file the card serves against a pinned reference
// thumbnail, not a screenshot of the rendered card. Engine differences in font
// smoothing and image scaling are not what this check is for; a wrong picture
// is, and the file is the picture. Layout is covered by home-portfolio-frame.
//
// Each card serves a desktop picture and a phone picture per theme, so each is
// pinned per card, per theme, per width. Re-pin with
// scripts/make-card-image-fixtures.mjs once the pictures are known to be right.
import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
const CARDS=[['sam','.project-sam'],['foa','.project-foa'],['cmp','.project-cmp'],['portal','.project-portal']];
const THEMES=['dark','light'];
const TOLERANCE=12; // mean absolute difference per channel, 0-255
const ref=(name,width)=>readFileSync(new URL(`../../fixtures/card-images/${name}-${width}.png`,import.meta.url));

// The picture that counts is the one painted on top: a card may keep a base
// image under a themed overlay (the Samantha card does), and only the top one
// is the picture a visitor sees.
const shownSrcs=(selector)=>{
 const card=document.querySelector(selector);
 const shown=[...card.querySelectorAll('.project-image img')].filter(e=>getComputedStyle(e).display!=='none');
 const top=(list)=>list.length?list[list.length-1].getAttribute('src'):null;
 return {desk:top(shown.filter(e=>!/phone/.test(e.className))),phone:top(shown.filter(e=>/phone/.test(e.className)))};
};
const thumb=async(src)=>{
 const res=await fetch(src); const blob=await res.blob(); const bmp=await createImageBitmap(blob);
 const w=200,h=Math.round(200*bmp.height/bmp.width);
 const c=document.createElement('canvas'); c.width=w; c.height=h;
 const g=c.getContext('2d',{willReadFrequently:true}); g.drawImage(bmp,0,0,w,h);
 return c.toDataURL('image/png');
};
const compare=async([a,b])=>{
 const load=(s)=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src='data:image/png;base64,'+s});
 const [x,y]=await Promise.all([load(a),load(b)]);
 const w=200,h=Math.round(200*x.height/x.width);
 const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});
 g.drawImage(x,0,0,w,h);const dx=g.getImageData(0,0,w,h).data;
 g.clearRect(0,0,w,h);g.drawImage(y,0,0,w,h);const dy=g.getImageData(0,0,w,h).data;
 let sum=0;for(let i=0;i<dx.length;i+=4){sum+=Math.abs(dx[i]-dy[i])+Math.abs(dx[i+1]-dy[i+1])+Math.abs(dx[i+2]-dy[i+2])}
 return {mean:sum/(w*h*3),widths:[x.width,y.width],heights:[x.height,y.height]};
};
const strip=(dataUrl)=>dataUrl.replace(/^data:image\/png;base64,/,'');

for(const width of[390,1440])for(const theme of THEMES)for(const [name,selector] of CARDS){
 test(`card image matches its reference thumbnail: ${name} in the ${theme} theme at ${width}`,async({browser})=>{
  const context=await browser.newContext({viewport:{width,height:1200},deviceScaleFactor:2,reducedMotion:'reduce'});
  await context.addInitScript(t=>{try{localStorage.setItem('nick-theme',t)}catch(e){}},theme);
  const page=await context.newPage();
  await page.goto('/');
  const card=page.locator(selector);
  await card.scrollIntoViewIfNeeded();
  const {desk,phone}=await page.evaluate(shownSrcs,selector);
  expect(desk,`${name} in the ${theme} theme shows no desktop picture`).toBeTruthy();
  const shot=await page.evaluate(thumb,desk);
  const diff=await page.evaluate(compare,[strip(shot),ref(`${name}-${theme}`,width).toString('base64')]);
  expect(diff.mean,`${name} in the ${theme} theme at ${width} differs from its reference thumbnail (mean ${diff.mean.toFixed(2)}, sizes ${JSON.stringify([diff.widths,diff.heights])})`).toBeLessThan(TOLERANCE);
  // The phone overlay is part of the card too: a wrong but same-size phone
  // picture would otherwise pass every other check.
  expect(phone,`${name} in the ${theme} theme shows no phone picture`).toBeTruthy();
  const phoneShot=await page.evaluate(thumb,phone);
  const phoneDiff=await page.evaluate(compare,[strip(phoneShot),ref(`${name}-phone-${theme}`,width).toString('base64')]);
  expect(phoneDiff.mean,`${name} in the ${theme} theme at ${width}: the phone picture differs from its reference (mean ${phoneDiff.mean.toFixed(2)})`).toBeLessThan(TOLERANCE);
  await context.close();
 });
}
