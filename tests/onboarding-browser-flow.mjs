import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const base=process.env.MOA_TEST_URL||'http://127.0.0.1:8787';
const output=process.env.GARDEN_QA_OUTPUT||'work/qa';
fs.mkdirSync(output,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||undefined,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[],writes=[];
const key='garden:onboarding:v1';
try{
  const context=await browser.newContext({viewport:{width:1440,height:1000}});
  context.on('page',p=>{
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',r=>{if(new URL(r.url()).origin===base&&r.method()!=='GET')writes.push(r.method()+' '+r.url())});
  });
  const page=await context.newPage();
  await page.goto(base+'/?ui=compact#put',{waitUntil:'domcontentloaded'});
  const welcome=page.getByRole('dialog',{name:'Garden 시작 안내'});
  await welcome.waitFor();
  assert.equal(await page.locator('.app-shell').evaluate(el=>el.closest('[inert]')!==null),true,'background controls are inert');
  await page.keyboard.press('/');assert.equal(new URL(page.url()).hash,'#put','workspace shortcuts do not leak through the dialog');
  await page.keyboard.press('Shift+Tab');
  assert.equal(await page.getByRole('button',{name:'3단계 생각을 피워요'}).evaluate(el=>el===document.activeElement),true,'focus wraps backwards');
  await page.keyboard.press('Tab');
  assert.equal(await page.getByRole('button',{name:'건너뛰기'}).evaluate(el=>el===document.activeElement),true,'focus wraps forwards');
  await page.screenshot({path:output+'/garden-onboarding-desktop.png'});
  await page.getByRole('button',{name:'다음으로',exact:true}).click();
  await page.locator('.welcome-stage-1').waitFor();
  await page.getByRole('button',{name:'이전 단계',exact:true}).click();
  await page.locator('.welcome-stage-0').waitFor();
  await page.getByRole('button',{name:'3단계 생각을 피워요'}).click();
  await page.locator('.welcome-stage-2').waitFor();
  const animated=await page.locator('.welcome-bloom').evaluate(el=>getComputedStyle(el).transitionDuration);
  assert.notEqual(animated,'0s','the plant has a growth transition');
  await page.screenshot({path:output+'/garden-onboarding-bloom.png'});
  await page.getByRole('button',{name:'Garden 시작하기',exact:true}).click();
  await welcome.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),'done');
  assert.equal(await page.locator('.app-shell').evaluate(el=>el.closest('[inert]')!==null),false);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('.specimen-canvas canvas').waitFor();
  assert.equal(await welcome.count(),0,'return visits open the garden directly');
  await page.screenshot({path:output+'/garden-compact-put-desktop.png'});

  for(const view of ['find','space']){
    await page.goto(base+'/?ui=compact-'+view+'#'+view,{waitUntil:'domcontentloaded'});
    await page.locator(view==='find'?'.search-box':'.space-canvas canvas').waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    if(view==='find'){
      const sizes=await page.evaluate(()=>Object.fromEntries(['.site-header','.main-nav button','.search-box','.library-sidebar>button','.type-filters button'].map(selector=>{const r=document.querySelector(selector).getBoundingClientRect();return [selector,{width:r.width,height:r.height}]})));
      assert.ok(sizes['.site-header'].width<=196);
      assert.ok(sizes['.main-nav button'].height<70);
      assert.ok(sizes['.search-box'].height<=58);
      assert.ok(sizes['.library-sidebar>button'].height<=36);
      console.log('Compact desktop dimensions:',JSON.stringify(sizes));
    }
    await page.screenshot({path:output+'/garden-compact-'+view+'-desktop.png'});
    await page.setViewportSize({width:390,height:844});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    const dock=await page.locator('.main-nav').boundingBox();
    assert.ok(dock.height<=58&&dock.y+dock.height<=844);
    await page.screenshot({path:output+'/garden-compact-'+view+'-mobile.png'});
    await page.setViewportSize({width:1440,height:1000});
  }
  await page.getByLabel('더보기',{exact:true}).click();
  await page.getByRole('button',{name:'Garden 소개',exact:true}).click();
  await welcome.waitFor();
  await page.keyboard.press('Escape');await welcome.waitFor({state:'hidden'});
  await context.close();

  // Fresh mobile visitors can skip, finish, and revisit without the entrance blocking normal work.
  for(const width of [390,320]){
    const mobile=await browser.newContext({viewport:{width,height:width===320?568:844},reducedMotion:'reduce'});
    const p=await mobile.newPage();p.on('pageerror',e=>errors.push(e.message));
    await p.goto(base+'/?ui=welcome-mobile#put',{waitUntil:'domcontentloaded'});
    const intro=p.getByRole('dialog',{name:'Garden 시작 안내'});await intro.waitFor();
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    const header=await p.locator('.welcome-header').boundingBox(),art=await p.locator('.welcome-illustration').boundingBox();
    assert.ok(art.y>=header.y+header.height-1,'short screens scroll the intro instead of overlapping the header');
    assert.equal(await p.locator('.welcome-floating-card').first().evaluate(el=>getComputedStyle(el).animationName),'none');
    if(width===390)await p.screenshot({path:output+'/garden-onboarding-mobile.png'});
    await p.getByRole('button',{name:'건너뛰기'}).click();await intro.waitFor({state:'hidden'});
    await p.reload({waitUntil:'domcontentloaded'});await p.locator('.specimen-canvas canvas').waitFor();
    assert.equal(await intro.count(),0);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    if(width===390)await p.screenshot({path:output+'/garden-compact-put-mobile.png'});
    await mobile.close();
  }
  const blocked=await browser.newContext({reducedMotion:'reduce'});
  await blocked.addInitScript(()=>{
    Object.defineProperty(Storage.prototype,'getItem',{value(){throw new DOMException('Storage unavailable','SecurityError')}});
    Object.defineProperty(Storage.prototype,'setItem',{value(){throw new DOMException('Storage unavailable','SecurityError')}});
  });
  const p=await blocked.newPage();p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base+'/?ui=storage-unavailable',{waitUntil:'domcontentloaded'});
  await p.getByRole('dialog',{name:'Garden 시작 안내'}).waitFor();
  await p.getByRole('button',{name:'건너뛰기'}).click();
  await p.getByRole('dialog',{name:'Garden 시작 안내'}).waitFor({state:'hidden'});
  await blocked.close();
  assert.deepEqual(writes,[],'the intro and density changes do not write resources or call AI');
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({firstVisit:true,threeSteps:true,growthAnimation:true,skip:true,completion:true,remembered:true,replayMenu:true,keyboardIsolation:true,focusTrap:true,reducedMotion:true,storageBlocked:true,compactControls:true,mobileWidths:[390,320],writes,errors}));
}finally{await browser.close()}
