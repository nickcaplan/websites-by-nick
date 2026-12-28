// Every project card uses one screen frame and one phone size, in both themes
// and at every width. The cards sit in one grid, so a frame or a phone that is
// a different size to its neighbours reads as a mistake even when each picture
// is the right picture (that is card-image-parity's job).
//
// The numbers are compared between cards rather than pinned to pixels, so the
// check keeps working at every width and fails only when a card drifts.
import {test,expect} from '@playwright/test';
const CARDS=[['sam','.project-sam'],['foa','.project-foa'],['cmp','.project-cmp'],['portal','.project-portal']];
const WIDTHS=[320,390,768,1024,1440];
const THEMES=['dark','light'];
const FRAME_TOLERANCE=1; // px between cards
const PICTURE_TOLERANCE=1.2; // px between a picture and its own content box, for layout rounding
const INSET_TOLERANCE=0.005; // share of the frame width

const measure=(cards)=>{
 const out={};
 for(const [name,selector] of cards){
  const card=document.querySelector(selector);
  const frameEl=card.querySelector('.project-image');
  const frame=frameEl.getBoundingClientRect();
  const cs=getComputedStyle(frameEl);
  const bx=(side)=>parseFloat(cs['border'+side+'Width'])||0;
  const content={w:frame.width-bx('Left')-bx('Right'),h:frame.height-bx('Top')-bx('Bottom')};
  const shown=[...card.querySelectorAll('.project-image img')].filter(e=>getComputedStyle(e).display!=='none');
  const desk=shown.filter(e=>!/phone/.test(e.className)).pop();
  const phone=shown.filter(e=>/phone/.test(e.className)).pop();
  const d=desk.getBoundingClientRect();
  const ph=phone?phone.getBoundingClientRect():null;
  out[name]={
   frame:{w:frame.width,h:frame.height,cw:content.w,ch:content.h},
   desk:{w:d.width,h:d.height},
   phone:ph?{w:ph.width,h:ph.height,right:frame.right-ph.right,top:ph.top-frame.top}:null,
  };
 }
 return out;
};

for(const width of WIDTHS)for(const theme of THEMES)test(`every card shares one screen frame and one phone size: ${width} ${theme}`,async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.setViewportSize({width,height:1000});
 await page.addInitScript(t=>{try{localStorage.setItem('nick-theme',t)}catch(e){}},theme);
 await page.goto('/');
 const cards=page.locator('.work .project');
 await expect(cards).toHaveCount(4);
 await cards.last().scrollIntoViewIfNeeded();
 const m=await page.evaluate(measure,CARDS);
 const names=CARDS.map(([n])=>n);
 const frame=m[names[0]].frame;
 const phone=m[names[0]].phone;
 for(const name of names){
  const c=m[name];
  expect(Math.abs(c.frame.w-frame.w),`${name} frame is ${c.frame.w.toFixed(1)} wide against ${frame.w.toFixed(1)}`).toBeLessThanOrEqual(FRAME_TOLERANCE);
  expect(Math.abs(c.frame.h-frame.h),`${name} frame is ${c.frame.h.toFixed(1)} tall against ${frame.h.toFixed(1)}`).toBeLessThanOrEqual(FRAME_TOLERANCE);
  expect(Math.abs(c.desk.w-c.frame.cw),`${name} picture is ${c.desk.w.toFixed(1)} wide in a ${c.frame.cw} frame`).toBeLessThanOrEqual(PICTURE_TOLERANCE);
  expect(Math.abs(c.desk.h-c.frame.ch),`${name} picture is ${c.desk.h.toFixed(1)} tall in a ${c.frame.ch} frame`).toBeLessThanOrEqual(PICTURE_TOLERANCE);
  expect(c.phone,`${name} shows no phone`).toBeTruthy();
  expect(Math.abs(c.phone.w-phone.w),`${name} phone is ${c.phone.w.toFixed(1)} wide against ${phone.w.toFixed(1)}`).toBeLessThanOrEqual(FRAME_TOLERANCE);
  expect(Math.abs(c.phone.h-phone.h),`${name} phone is ${c.phone.h.toFixed(1)} tall against ${phone.h.toFixed(1)}`).toBeLessThanOrEqual(FRAME_TOLERANCE);
  expect(Math.abs(c.phone.right/frame.w-phone.right/frame.w),`${name} phone sits ${(c.phone.right/frame.w*100).toFixed(2)}% from the right against ${(phone.right/frame.w*100).toFixed(2)}%`).toBeLessThanOrEqual(INSET_TOLERANCE);
  expect(Math.abs(c.phone.top+c.phone.h/2-c.frame.h/2),`${name} phone is not centred in its frame`).toBeLessThanOrEqual(FRAME_TOLERANCE);
 }
});
