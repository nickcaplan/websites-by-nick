// Re-pin the work-card image references used by card-image-parity.spec.mjs.
//
// Each card serves one picture per theme, plus a phone picture per theme, so
// the reference set is per card, per theme, per width. The thumbnail is made
// exactly the way the spec makes it: fetch the file, draw it 200px wide, and
// keep the PNG. Run this only when the pictures are known to be right.
import {chromium} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';

const CARDS=[['sam','.project-sam'],['foa','.project-foa'],['cmp','.project-cmp'],['portal','.project-portal']];
const WIDTHS=[390,1440];
const THEMES=['dark','light'];
const port=process.env.PORT||execFileSync(process.execPath,['-e',"const s=require('net').createServer().listen(0,'127.0.0.1',()=>{console.log(s.address().port);s.close()})"],{encoding:'utf8'}).trim();
const origin=`http://127.0.0.1:${port}`;
const out=fileURLToPath(new URL('../tests/fixtures/card-images/',import.meta.url));
mkdirSync(out,{recursive:true});

const {spawn}=await import('node:child_process');
const srv=spawn(process.execPath,['scripts/serve-static.mjs','--port',String(port)],{stdio:'ignore'});
await new Promise(r=>setTimeout(r,1500));

const browser=await chromium.launch({channel:'chrome'});
for(const width of WIDTHS){
  for(const theme of THEMES){
    const context=await browser.newContext({viewport:{width,height:1200},deviceScaleFactor:2,reducedMotion:'reduce'});
    await context.addInitScript(t=>{try{localStorage.setItem('nick-theme',t)}catch(e){}},theme);
    const page=await context.newPage();
    await page.goto(origin+'/');
    for(const [name,selector] of CARDS){
      const card=page.locator(selector);
      await card.scrollIntoViewIfNeeded();
      // The picture that counts is the one painted on top: a card may keep a
      // base image under a themed overlay (the Samantha card does), and only
      // the top one is the picture a visitor sees.
      const srcs=await card.locator('.project-image img').evaluateAll(es=>{
        const shown=es.filter(e=>getComputedStyle(e).display!=='none');
        const top=(list)=>list.length?list[list.length-1].getAttribute('src'):null;
        return {desk:top(shown.filter(e=>!/phone/.test(e.className))),phone:top(shown.filter(e=>/phone/.test(e.className)))};
      });
      for(const [kind,src] of [['',srcs.desk],['-phone',srcs.phone]]){
        if(!src) throw new Error(`${name} ${theme} ${width}: no ${kind||'desktop'} picture is shown`);
        const png=await page.evaluate(async(src)=>{
          const res=await fetch(src); const blob=await res.blob(); const bmp=await createImageBitmap(blob);
          const w=200,h=Math.round(200*bmp.height/bmp.width);
          const c=document.createElement('canvas'); c.width=w; c.height=h;
          const g=c.getContext('2d',{willReadFrequently:true}); g.drawImage(bmp,0,0,w,h);
          return c.toDataURL('image/png');
        },src);
        writeFileSync(`${out}${name}${kind}-${theme}-${width}.png`,Buffer.from(png.replace(/^data:image\/png;base64,/,''),'base64'));
      }
      console.log(`${name}${''} ${theme} ${width}: ${srcs.desk} / ${srcs.phone}`);
    }
    await context.close();
  }
}
await browser.close();
srv.kill();
