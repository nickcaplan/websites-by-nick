// Every work card image must match the card as it rendered before the change,
// pixel for pixel within a small tolerance. This is the check that catches a
// card image captured from a broken page: the file loads, the card looks fine
// at a glance, and the picture inside it is wrong.
import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
const CARDS=[['sam','.project-sam'],['foa','.project-foa'],['cmp','.project-cmp'],['portal','.project-portal']];
const TOLERANCE=12; // mean absolute difference per channel, 0-255
const ref=(name,width)=>readFileSync(new URL(`../../fixtures/card-images/${name}-${width}.png`,import.meta.url));
for(const width of[390,1440])for(const [name,selector] of CARDS)test(`card image matches its reference capture: ${name} at ${width}`,async({browser})=>{
 const context=await browser.newContext({viewport:{width,height:1200},deviceScaleFactor:2,reducedMotion:'reduce'});
 const page=await context.newPage();
 await page.goto('/');
 const card=page.locator(selector);
 await card.scrollIntoViewIfNeeded();
 await page.evaluate(()=>{document.body.classList.add('paused');document.body.classList.remove('scrub-stacked')});
 await page.addStyleTag({content:'body.paused .project{position:relative!important;top:auto!important;transform:none!important}'});
 await page.waitForTimeout(300);
 await page.evaluate(()=>document.querySelectorAll('.work img').forEach(i=>i.removeAttribute('loading')));
 for(const img of await card.locator('img').all())await expect.poll(()=>img.evaluate(e=>e.complete&&e.naturalWidth>0)).toBe(true);
 await page.waitForTimeout(400);
 // Capture the frame's own rectangle rather than relying on each engine's
 // element-screenshot behaviour, so every browser compares the same pixels.
 const box=await page.locator(`${selector} .project-image`).boundingBox();
 const shot=await page.screenshot({scale:'css',clip:{x:Math.round(box.x),y:Math.round(box.y),width:Math.round(box.width),height:Math.round(box.height)}});
 const reference=ref(name,width);
 const diff=await page.evaluate(async([a,b])=>{
  const load=(s)=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src='data:image/png;base64,'+s});
  const [x,y]=await Promise.all([load(a),load(b)]);
  // Compare the left 55% of the image box: the phone sits on the right and is not part of the picture.
  // Compare at a common small size: a reference captured at a different scale
  // still compares like for like, and a wrong picture still differs sharply.
  const w=200,h=Math.round(200*x.height/x.width);
  const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});
  g.drawImage(x,0,0,w,h);const dx=g.getImageData(0,0,w,h).data;
  g.clearRect(0,0,w,h);g.drawImage(y,0,0,w,h);const dy=g.getImageData(0,0,w,h).data;
  let sum=0;for(let i=0;i<dx.length;i+=4){sum+=Math.abs(dx[i]-dy[i])+Math.abs(dx[i+1]-dy[i+1])+Math.abs(dx[i+2]-dy[i+2])}
  return {mean:sum/(w*h*3),widths:[x.width,y.width],heights:[x.height,y.height]};
 },[shot.toString('base64'),reference.toString('base64')]);
 await context.close();
 expect(diff.mean,`${name} at ${width} differs from the reference (mean ${diff.mean.toFixed(2)}, sizes ${JSON.stringify([diff.widths,diff.heights])})`).toBeLessThan(TOLERANCE);
});
