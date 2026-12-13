import{test,expect}from'@playwright/test';
for(const width of[390,1440])for(const theme of['light','dark'])test(`uniform gaps between mixed-element project cards ${width} ${theme}`,async({page})=>{
 await page.setViewportSize({width,height:1000});await page.emulateMedia({reducedMotion:'reduce'});await page.addInitScript(t=>localStorage.setItem('nick-theme',t),theme);await page.goto('/');const gaps=await page.evaluate(()=>{const cards=[...document.querySelectorAll('.work > .project')],r=e=>e.getBoundingClientRect();return cards.slice(1).map((c,i)=>r(c).top-r(cards[i]).bottom)});expect(gaps.length).toBe(3);for(const g of gaps)expect(g).toBeCloseTo(gaps[0],0);expect(gaps[2]).toBeGreaterThan(0);
});
