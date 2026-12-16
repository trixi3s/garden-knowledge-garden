import {chromium} from 'playwright';
import fs from 'node:fs';
fs.mkdirSync('work/qa',{recursive:true});
import assert from 'node:assert/strict';
const base=process.env.MOA_TEST_URL||'http://127.0.0.1:8787';
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||undefined,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const created=[];const runTag=`E2E_${crypto.randomUUID()}`;
try{
 const context=await browser.newContext({viewport:{width:1365,height:1050}});await context.addInitScript(()=>localStorage.setItem('garden:onboarding:v1','done'));const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 let failedOnce=false;const requests={retry:0,okay:0};
 await context.route(base+'/api/resources',async route=>{
  const req=route.request();if(req.method()!=='POST'){await route.continue();return;}
  const body=req.postDataBuffer().toString();
  if(body.includes('e2e-retry.md')){requests.retry++;if(!failedOnce){failedOnce=true;const response=await route.fetch();assert.equal(response.status(),201);await route.abort('failed');return;}}
  if(body.includes('e2e-okay.txt'))requests.okay++;
  await route.continue();
 });
 await page.goto(base,{waitUntil:'domcontentloaded'});
 const editor=page.getByRole('textbox',{name:'텍스트 직접 작성 또는 링크'});await editor.fill('# 직접 작성\n'+runTag+' <script>globalThis.pwned=true</script>');await page.getByRole('button',{name:'나의 공간에 담기',exact:true}).waitFor();
 await page.locator('.unified-submit:not([disabled])').waitFor();await editor.press('Control+Enter');await page.getByRole('region',{name:'자료 처리 현황'}).waitFor();await page.locator('.job-completed').waitFor();
 let data=await (await context.request.get(base+'/api/resources?q='+encodeURIComponent(runTag))).json();assert.equal(data.resources.length,1);created.push(data.resources[0].id);assert.equal(data.resources[0].type,'note');
 const transfer=await page.evaluateHandle(()=>{const t=new DataTransfer();t.items.add(new File(['# Markdown 제목\nMarkdown재시도검사 <script>globalThis.pwned=true</script>'],'e2e-retry.md',{type:'text/markdown'}));t.items.add(new File(['성공항목은다시보내지않기'],'e2e-okay.txt',{type:'text/plain'}));return t});await page.locator('.unified-capture').dispatchEvent('drop',{dataTransfer:transfer});await editor.fill(runTag);await page.getByRole('button',{name:'나의 공간에 담기',exact:true}).click();await page.locator('.job-failed').waitFor();await page.locator('.job-completed').nth(1).waitFor();
 data=await (await context.request.get(base+'/api/resources?q='+encodeURIComponent(runTag))).json();for(const r of data.resources)if(r.fileName?.startsWith('e2e-'))created.push(r.id);
 assert.equal(data.resources.filter(r=>r.fileName==='e2e-retry.md').length,1);await page.screenshot({path:'work/qa/import-failed-desktop.png',fullPage:true});
 await page.reload({waitUntil:'domcontentloaded'});await page.locator('.job-failed').waitFor();assert.equal(await page.locator('.job-completed').count(),2);
 await page.getByRole('button',{name:'실패한 자료 다시 시도',exact:true}).click();await page.locator('.job-completed').nth(2).waitFor();assert.equal(await page.locator('.job-failed').count(),0);assert.deepEqual(requests,{retry:2,okay:1});
 data=await (await context.request.get(base+'/api/resources?q='+encodeURIComponent(runTag))).json();assert.equal(data.resources.filter(r=>r.fileName==='e2e-retry.md').length,1);
 await page.getByRole('button',{name:'e2e-retry.md 자료 보기',exact:true}).click();await page.getByRole('dialog').waitFor();assert.match(await page.locator('.detail-body pre').innerText(),/Markdown재시도검사/);assert.equal(await page.evaluate(()=>globalThis.pwned),undefined);await page.getByRole('button',{name:'닫기',exact:true}).click();
 await page.screenshot({path:'work/qa/import-completed-desktop.png',fullPage:true});await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.screenshot({path:'work/qa/import-completed-mobile.png',fullPage:true});
 await page.getByRole('button',{name:'완료 기록 비우기',exact:true}).click();await page.locator('.import-monitor').waitFor({state:'hidden'});await page.reload({waitUntil:'domcontentloaded'});await page.locator('.recent-grid .resource-card').first().waitFor();assert.equal(await page.locator('.import-monitor').count(),0);
 assert.equal((await (await context.request.get(base+'/api/resources?q='+encodeURIComponent(runTag))).json()).resources.filter(r=>created.includes(r.id)).length,3);
 console.log(JSON.stringify({directText:true,markdownDrop:true,perItemStages:true,lostAcknowledgement:true,reloadRecovery:true,failedOnlyRetry:true,noDuplicateRecords:true,noScriptExecution:true,mobileOverflow:false,errors}));
 await context.close();
}finally{
 await browser.close();
 try{const remaining=await (await fetch(base+'/api/resources?q='+encodeURIComponent(runTag))).json();for(const r of remaining.resources||[])if(!created.includes(r.id))created.push(r.id)}catch{}
 for(const id of created)await fetch(base+'/api/resources/'+id,{method:'DELETE'}).catch(()=>{});
}
