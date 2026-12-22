const { chromium, webkit } = require('playwright');
const engine = process.env.BROWSER_ENGINE || 'chromium';
const browserType = { chromium, webkit }[engine];
if (!browserType) throw Error('Unsupported browser: '+engine);
const assert = require('node:assert/strict');
const SITE='https://shoumanlive.com';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function waitForRelease(){
 for(let i=0;i<14;i++){
  try{const r=await fetch(SITE+'/?browser-check='+Date.now(),{signal:AbortSignal.timeout(12000)});if(r.ok&&(await r.text()).includes('assets/signature.css?v=original-20261222b'))return;}catch{}
  await sleep(12000);
 }
 throw Error('Current release is not visible on public homepage');
}
(async()=>{
 await waitForRelease();
 const browser=await browserType.launch({headless:true});
 const outcomes=[];
 try{
 for(const width of (engine==='webkit'?[320,390]:[320,390,1440])){
  const context=await browser.newContext({viewport:{width,height:width<500?844:920},isMobile:width<500,hasTouch:width<500,deviceScaleFactor:1,serviceWorkers:'block',reducedMotion:'reduce'});
  // Verify the static site is usable during server outages without contacting the news server.
  await context.route('**/webhook/**',route=>route.abort());
  let archiveManifestAttempts=0;
  await context.route('**/archive-days/manifest.json',route=>++archiveManifestAttempts===1?route.abort():route.continue());
  const page=await context.newPage();const errors=[];page.on('pageerror',error=>errors.push(error.stack||error.message));
  try{
   const start=Date.now(),response=await page.goto(SITE+'/',{waitUntil:'domcontentloaded',timeout:45000});
   assert(response&&response.ok(),'Homepage response failed');
   assert(await page.locator('#edition-status').count()===1,'Missing connection status indicator');
   const card=page.locator('#stories article>a[data-news-post]').first();
   await card.waitFor({timeout:20000});const ready=Date.now()-start;
   assert(await page.locator('#stories article').count()<=5,'Initial news page is too large');
   assert(await page.locator('#video .cards article').count()<=10,'Initial video batch exceeds 10');
   const metrics=await page.evaluate(()=>({viewport:innerWidth,scroll:document.documentElement.scrollWidth,feed:window.shoumanPosts.length,load:performance.getEntriesByType('navigation')[0]?.domContentLoadedEventEnd}));
   assert(metrics.scroll<=metrics.viewport+2,'Horizontal page overflow '+metrics.scroll+' / '+metrics.viewport);
   // Verify the actual RTL header functions, not merely its appearance.
   const menuButton=page.locator('header .mast > .sl-dr-open');
   await menuButton.waitFor({state:'visible',timeout:8000});
   assert(await page.locator('header .brand').evaluate(el=>getComputedStyle(el).backgroundImage.includes('masthead.webp')),'Original Arabic artwork not restored');
   for(const action of ['saved','search'])assert(await page.locator('header [data-action="'+action+'"]').isVisible(),action+' action hidden');
   const liveAction=page.locator('header .go-live');
   assert(await liveAction.isVisible(),'Red live icon hidden');
   assert.equal(await liveAction.getAttribute('href'),'#live','Live icon lost its target');
   const bell=page.locator('header .tools .bell');assert(await bell.isVisible(),'Notification icon hidden');
   const bounds=await page.evaluate(()=>({menu:document.querySelector('header .sl-dr-open').getBoundingClientRect(),brand:document.querySelector('header .brand').getBoundingClientRect(),tools:document.querySelector('header .tools').getBoundingClientRect()}));
   assert(bounds.menu.left>bounds.brand.left,'Arabic menu is not at the right of the logo');
   assert(bounds.tools.right<bounds.brand.left,'Arabic action icons are not grouped on far left');
   await menuButton.click();assert(await page.locator('html.sl-dr-on').count()===1,'Menu icon does not open drawer');
   assert.equal(await page.locator('.sl-dr-follow a').count(),4,'Expected four branded social links');
   for(const key of ['Telegram','X','Facebook','TikTok']){
     const link=page.locator('.sl-dr-follow [data-social="'+key+'"]');
     assert.equal(await link.count(),1,'Missing '+key+' shortcut');
     assert(await link.locator('.sl-dr-social-icon svg path').count()===1,key+' has no recognizable vector icon');
     assert((await link.getAttribute('href')).startsWith('https://'),key+' destination invalid');
   }
   await page.locator('.sl-dr-x').click();assert(await page.locator('html.sl-dr-on').count()===0,'Menu close failed');
   await page.locator('header [data-action="saved"]').click();
   await page.locator('#finder[open]').waitFor({timeout:5000});
   assert((await page.locator('#finder h2').innerText()).includes('المحفوظة'),'Bookmark icon did not open saved news');
   await page.locator('#finder .close').click();
   if(await page.locator('#sections').isVisible()){
     await page.locator('#sections').click();assert.equal(await page.locator('#sections').getAttribute('aria-expanded'),'true');
     await page.keyboard.press('Escape');assert.equal(await page.locator('#sections').getAttribute('aria-expanded'),'false');
   }
   if(await page.locator('#more-news button').first().isVisible()){
    await page.locator('#more-news button').first().click();
    const firstBatch=await page.locator('#stories article').count();
    assert(firstBatch>5&&firstBatch<=20,'Expanded first batch invalid');
    if(await page.locator('#more-news button').first().isVisible()){await page.locator('#more-news button').first().click();const n=await page.locator('#stories article').count();assert(n>firstBatch&&n<=40,'Progressive news batch invalid')}
    await page.locator('#more-news button').last().click();
    assert(await page.locator('#stories article').count()<=5,'Collapse did not restore initial batch');
   }
   if(await page.locator('#more-videos button').isVisible()){const n=await page.locator('#video .cards article').count();await page.locator('#more-videos button').click();assert(await page.locator('#video .cards article').count()>n,'More videos did not load')}
   await card.click();await page.locator('#reader[open]').waitFor({timeout:8000});
   assert((await page.locator('#reader h2').first().innerText()).trim().length>3,'Reader headline missing');
   const path=await page.locator('#reader .reader-permalink').getAttribute('href');
   assert(/^\/news\/(?:w)?\d+$/.test(path),'Reader missing internal permanent link');
   await page.locator('#reader .close').click();
   await page.locator('header [data-action=search]').click();
   await page.locator('#finder[open]').waitFor({timeout:5000});assert(await page.locator('#finder .results a').count()<=24,'Search renders too many initial results');
   await page.locator('#finder input').fill('');await page.locator('#finder .results a').first().waitFor({timeout:5000});await page.locator('#finder .close').click();
   // Archive lives inside the intentionally collapsed More Tools section.
   const moreTools=page.locator('#sl-more-tools');
   await moreTools.locator(':scope > summary').click();
   assert(await moreTools.evaluate(el=>el.open),'More Tools section did not open');
   // Keyboard-accessible toggle avoids the moving breaking ticker intercepting a pointer click.
   await page.locator('#desk-archive summary').press('Enter');
   await page.locator('#desk-archive-list a').first().waitFor({timeout:15000});
   await page.waitForFunction(()=>document.querySelector('#desk-archive-state')?.textContent.includes('إجمالي الأرشيف'),null,{timeout:25000}).catch(async error=>{const state=await page.locator('#desk-archive-state').innerText();throw Error('Archive manifest unavailable: '+state+' ('+error.message+')')});
   await page.locator('#desk-q').fill('اختبار-لا-وجود-له-123456');
   await page.waitForFunction(()=>document.querySelector('#desk-archive-list')?.textContent.includes('لا توجد'),null,{timeout:8000});
   assert(await page.locator('#desk-archive').evaluate(e=>e.open),'Archive did not open');
   assert(archiveManifestAttempts>=2,'Missing manifest retry after simulated outage');
   await page.goto(SITE+path,{waitUntil:'domcontentloaded',timeout:30000});
   assert((await page.locator('article h1').first().innerText()).trim().length>3,'Permanent page missing headline');
   const articleOverflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert(articleOverflow<=2,'Article overflows viewport by '+articleOverflow);
   assert(!errors.length,'Uncaught page errors: '+errors.join('; '));
   outcomes.push({width,readyMs:ready,metrics,articleOverflow,status:'PASS'});
  }catch(error){outcomes.push({width,status:'FAIL',error:error.message,errors});}
  finally{await context.close()}
 }
 }finally{await browser.close()}
 console.log(JSON.stringify({engine,outcomes},null,2));
 if(outcomes.some(r=>r.status==='FAIL'))process.exitCode=1;
})().catch(error=>{console.error(error);process.exitCode=1});
