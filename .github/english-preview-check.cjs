const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const site='https://shoumanlive.com',engine=process.env.BROWSER_ENGINE||'chromium';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function waitForPreview(){
 for(let i=0;i<18;i++){try{const r=await fetch(site+'/en/?check='+Date.now(),{signal:AbortSignal.timeout(10000)});if(r.ok&&(await r.text()).includes('english-site.js'))return;}catch{} await sleep(10000)}
 throw Error('English preview not yet deployed');
}
(async()=>{
 await waitForPreview();
 const browser=await ({chromium,webkit}[engine]).launch();
 try{
 for(const width of (engine==='webkit'?[320,390]:[320,390,1440])){
  const context=await browser.newContext({viewport:{width,height:844},isMobile:width<500,hasTouch:width<500,serviceWorkers:'block'});
  await context.route('**/*',r=>r.request().url().startsWith(site+'/')?r.continue():r.abort());
  const entries=width===390?{'zFE5HR_W2-E':{segments:[{time:'00:01',text:'Synthetic UI test only'}]}}:{};
  await context.route('**/assets/english-transcripts.json',r=>r.fulfill({json:{entries}}));
  const page=await context.newPage(), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try{
    await page.goto(site+'/en/',{waitUntil:'domcontentloaded',timeout:40000});
    await page.locator('#news .card').first().waitFor({timeout:20000});
    assert.equal(await page.locator('html').getAttribute('lang'),'en');
    assert.equal(await page.locator('html').getAttribute('dir'),'ltr');
    assert(await page.locator('.language').isVisible());
    assert.equal(await page.locator('.language').getAttribute('href'),'/');
    assert(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)<=2,'Horizontal overflow');
    const lead=await page.locator('#lead button').innerText();
    assert(!(await page.locator('#news .card button').allInnerTexts()).includes(lead),'Repeated lead');
    assert.equal(await page.locator('#status').isVisible(),false);
    if(width<=800){
      assert.equal(await page.locator('nav > :visible').count(),4);
      assert.equal(await page.locator('nav > :visible').evaluateAll(els=>new Set(els.map(el=>el.offsetTop)).size),1);
    }
    await page.locator('#news .card button').first().click();
    assert(await page.locator('#reader').isVisible());
    assert((await page.locator('#reader-title').innerText()).length>3);
    await page.getByRole('button',{name:'Save article',exact:true}).click();
    await page.locator('#close').click();
    if(width<=800)await page.locator('#sections-toggle').click();
    await page.locator('#saved').click();
    assert.equal(await page.locator('#news .card').count(),1);
    if(width<=800)await page.locator('#sections-toggle').click();
    await page.locator('#saved').click();
    await page.locator('#search').fill('zzzzzzzz_no_matching_story');
    assert((await page.locator('#news').innerText()).includes('No matching'));
    await page.locator('#search').fill('');
    await page.locator('#interviews .card button').first().click();
    const transcript=await page.locator('.transcript').innerText();
    assert(transcript.includes('English transcript'));
    const frame=await page.locator('#reader iframe').count()?await page.locator('#reader iframe').getAttribute('src'):'';
    if(width===390&&frame.includes('zFE5HR_W2-E'))assert(transcript.includes('Synthetic UI test only'));
    else assert(transcript.includes('No English transcript'));
    if(frame)assert(frame.includes('cc_lang_pref=en'));
    await page.locator('#close').click();
    await page.locator('.language').click();
    await page.waitForLoadState('domcontentloaded');
    assert.equal(await page.locator('html').getAttribute('lang'),'ar');
    assert(!errors.length,errors.join('; '));
    console.log('PASS '+engine+' '+width+'px: English layout, articles, saved news, search, transcript state, Arabic return');
  }finally{await context.close()}
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
