// Every work card must deliver the picture it is meant to. This is the check
// that catches a card image captured from a broken page: the file loads, the
// card looks fine at a glance, and the picture inside it is wrong.
//
// It compares the image file the card serves against a pinned reference
// thumbnail, not a screenshot of the rendered card. Engine differences in font
// smoothing and image scaling are not what this check is for; a wrong picture
// is, and the file is the picture. Layout is covered by home-portfolio-frame.
import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
const CARDS=[['sam','.project-sam'],['foa','.project-foa'],['cmp','.project-cmp'],['portal','.project-portal']];
const TOLERANCE=12; // mean absolute difference per channel, 0-255
const ref=(name,width)=>readFileSync(new URL(`../../fixtures/card-images/${name}-${width}.png`,import.meta.url));
for(const width of[390,1440])for(const [name,selector] of CARDS)test(`card image matches its reference thumbnail: ${name} at ${width}`,async({browser})=>{
 const context=await browser.newContext({viewport:{width,height:1200},deviceScaleFactor:2,reducedMotion:'reduce'});
 const page=await context.newPage();
 await page.goto('/');
 const card=page.locator(selector);
 await card.scrollIntoViewIfNeeded();
 const src=await card.locator('.project-image img').first().getAttribute('src');
 const shot=await page.evaluate(async(src)=>{
  const res=await fetch(src); const blob=await res.blob(); const bmp=await createImageBitmap(blob);
  const w=200,h=Math.round(200*bmp.height/bmp.width);
  const c=document.createElement('canvas'); c.width=w; c.height=h;
  const g=c.getContext('2d',{willReadFrequently:true}); g.drawImage(bmp,0,0,w,h);
  return c.toDataURL('image/png');
 },src);
 // The phone overlay is part of the card too: a wrong but same-size phone
 // picture would otherwise pass every other check.
 const phoneSrc=await card.locator('.project-image img').evaluateAll(es=>{
   const el=es.find(e=>/phone/.test(e.className)&&getComputedStyle(e).display!=='none');
   return el?el.getAttribute('src'):null;
 });
 const phoneShot=phoneSrc?await page.evaluate(async(src)=>{
  const res=await fetch(src); const blob=await res.blob(); const bmp=await createImageBitmap(blob);
  const w=200,h=Math.round(200*bmp.height/bmp.width);
  const c=document.createElement('canvas'); c.width=w; c.height=h;
  const g=c.getContext('2d',{willReadFrequently:true}); g.drawImage(bmp,0,0,w,h);
  return c.toDataURL('image/png');
 },phoneSrc):null;
 const reference=ref(name,width);
 const diff=await page.evaluate(async([a,b])=>{
  const load=(s)=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src='data:image/png;base64,'+s});
  const [x,y]=await Promise.all([load(a),load(b)]);
  const w=200,h=Math.round(200*x.height/x.width);
  const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});
  g.drawImage(x,0,0,w,h);const dx=g.getImageData(0,0,w,h).data;
  g.clearRect(0,0,w,h);g.drawImage(y,0,0,w,h);const dy=g.getImageData(0,0,w,h).data;
  let sum=0;for(let i=0;i<dx.length;i+=4){sum+=Math.abs(dx[i]-dy[i])+Math.abs(dx[i+1]-dy[i+1])+Math.abs(dx[i+2]-dy[i+2])}
  return {mean:sum/(w*h*3),widths:[x.width,y.width],heights:[x.height,y.height]};
 },[shot.replace(/^data:image\/png;base64,/,''),reference.toString('base64')]);
 const phoneDiff=phoneShot?await page.evaluate(async([a,b])=>{
  const load=(s)=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src='data:image/png;base64,'+s});
  const [x,y]=await Promise.all([load(a),load(b)]);
  const w=200,h=Math.round(200*x.height/x.width);
  const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});
  g.drawImage(x,0,0,w,h);const dx=g.getImageData(0,0,w,h).data;
  g.clearRect(0,0,w,h);g.drawImage(y,0,0,w,h);const dy=g.getImageData(0,0,w,h).data;
  let sum=0;for(let i=0;i<dx.length;i+=4){sum+=Math.abs(dx[i]-dy[i])+Math.abs(dx[i+1]-dy[i+1])+Math.abs(dx[i+2]-dy[i+2])}
  return {mean:sum/(w*h*3)};
 },[phoneShot.replace(/^data:image\/png;base64,/,''),ref(`${name}-phone`,width).toString('base64')]):null;
 await context.close();
 expect(diff.mean,`${name} at ${width} differs from its reference thumbnail (mean ${diff.mean.toFixed(2)}, sizes ${JSON.stringify([diff.widths,diff.heights])})`).toBeLessThan(TOLERANCE);
 if(phoneDiff)expect(phoneDiff.mean,`${name} at ${width}: the phone picture differs from its reference (mean ${phoneDiff.mean.toFixed(2)})`).toBeLessThan(TOLERANCE);
});
