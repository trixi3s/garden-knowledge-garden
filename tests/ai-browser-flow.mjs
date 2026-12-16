import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdtemp,rm,mkdir} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
await mkdir(path.resolve('work/qa'),{recursive:true});
const dataDir=await mkdtemp(path.resolve('work/qa/ai-data-'));const base='http://127.0.0.1:8798';
const server=spawn(process.execPath,['--import','./tests/gemini-browser-double.mjs','dist-local/server.mjs'],{env:{...process.env,PORT:'8798',MOA_DATA_DIR:dataDir,GEMINI_API_KEY:'test-only-browser-key'},stdio:['ignore','pipe','pipe']});let serverLog='';server.stderr.on('data',chunk=>{serverLog+=chunk});
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(base+'/api/health')).ok)break}catch{}if(i===99)throw new Error('Test server did not start: '+serverLog);await new Promise(r=>setTimeout(r,100))}
 const ids=[];for(const [title,text]of[['발표 계획 A','발표 예산은 100만원이다. 발표 일정은 수요일이다.'],['발표 계획 B','발표 예산은 200만원이다.']]){const f=new FormData();f.set('type','auto');f.set('title',title);f.set('text',text);const res=await fetch(base+'/api/resources',{method:'POST',body:f});assert.equal(res.status,201);ids.push((await res.json()).resource.id)}
 browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||undefined,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const context=await browser.newContext({viewport:{width:1440,height:1100},reducedMotion:'reduce'});await context.addInitScript(()=>localStorage.setItem('garden:onboarding:v1','done'));const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/#space',{waitUntil:'domcontentloaded'});await page.getByRole('tab',{name:'정보 융합 실험실',exact:true}).waitFor();await page.locator('.space-canvas canvas').waitFor();
 // Select a real flower through its projected, accessible scene label.
 const flowerLabel=page.getByRole('button',{name:'발표 계획 B 꽃 선택',exact:true});await flowerLabel.waitFor();await flowerLabel.click();
 const selected=page.locator('.lab-source-row input:checked');await selected.waitFor();assert.equal(await selected.count(),1,'flower selection is connected to the original AI source selection');
 await flowerLabel.click();const blossom=await flowerLabel.boundingBox();await page.mouse.click(blossom.x+blossom.width/2,blossom.y-64);await selected.waitFor();assert.equal(await selected.count(),1,'native flower geometry is pickable through the canvas');
 assert.equal(await page.getByRole('button',{name:'아이디어 융합하기',exact:true}).isEnabled(),false);
 await page.getByRole('tab',{name:'AI 다중 토론실',exact:true}).click();assert.equal(await page.getByRole('button',{name:'토론 시작하기',exact:true}).isEnabled(),true,'one source enables debate');
 await page.getByRole('tab',{name:'지식 충돌 및 공백 탐지',exact:true}).click();assert.equal(await page.getByRole('button',{name:'연결 분석하기',exact:true}).isEnabled(),false,'comparison still needs two sources');
 await page.getByRole('tab',{name:'정보 융합 실험실',exact:true}).click();
 const unchecked=page.locator('.lab-source-row input:not(:checked)');await unchecked.first().check();await page.getByRole('textbox',{name:'어떤 관점으로 살펴볼까요?'}).fill('새로운 발표 서비스 아이디어');
 await page.getByRole('button',{name:'아이디어 융합하기',exact:true}).click();await page.locator('.fusion-result').waitFor();const openGenerated=page.getByRole('button',{name:'저장된 융합 자료 열기'});await openGenerated.waitFor();
 let history=await(await fetch(base+'/api/ai/runs')).json();assert.equal(history.runs.length,1);assert.equal(history.runs[0].status,'completed');assert.ok(history.runs[0].generatedResourceId);assert.equal((await(await fetch(base+'/api/resources')).json()).resources.length,3);
 await openGenerated.click();await page.getByRole('dialog').waitFor();assert.match(await page.locator('.detail-body pre').innerText(),/융합의 근거/);assert.equal(await page.evaluate(()=>globalThis.aiPwned),undefined);await page.getByRole('button',{name:'닫기',exact:true}).click();
 await page.getByRole('checkbox',{name:'발표 계획 B AI 자료 선택',exact:true}).uncheck();assert.equal(await page.locator('.lab-source-row input:checked').count(),1);
 await page.getByRole('tab',{name:'AI 다중 토론실',exact:true}).click();await page.getByRole('button',{name:'토론 시작하기',exact:true}).click();await page.getByRole('button',{name:'남은 발언 이어서 시도',exact:true}).waitFor();assert.equal(await page.locator('.debate-turn').count(),1);
 await page.getByRole('button',{name:'남은 발언 이어서 시도',exact:true}).click();await page.locator('.debate-turn.role-conclusion').waitFor();assert.equal(await page.locator('.debate-turn').count(),4);assert.equal(await page.evaluate(()=>globalThis.aiPwned),undefined);
 await page.getByRole('button',{name:'저장된 토론 자료 열기',exact:true}).click();await page.getByRole('dialog').waitFor();const debateBody=await page.locator('.detail-body pre').innerText();for(const role of ['전문가','비판자','창작자','최종 결론'])assert.ok(debateBody.includes(role));await page.getByRole('button',{name:'닫기',exact:true}).click();
 await page.getByRole('checkbox',{name:'발표 계획 B AI 자료 선택',exact:true}).check();
 await page.getByRole('tab',{name:'지식 충돌 및 공백 탐지',exact:true}).click();await page.getByRole('button',{name:'연결 분석하기',exact:true}).click();await page.locator('.finding-relation').waitFor();assert.equal(await page.locator('.finding-card').count(),3);await page.locator('.finding-contradiction .evidence-list summary').click();await page.locator('.finding-contradiction').getByRole('button',{name:'3D에서 강조',exact:true}).click();await page.locator('.finding-contradiction.focused').waitFor();assert.equal(await page.locator('.graph-legend').count(),1);
 if(process.env.GARDEN_SKIP_SCREENSHOTS!=='1')await page.screenshot({path:'work/qa/ai-analysis-desktop.png',fullPage:true});await page.setViewportSize({width:390,height:844});await page.locator('.lab-mode-tabs').scrollIntoViewIfNeeded();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);if(process.env.GARDEN_SKIP_SCREENSHOTS!=='1')await page.screenshot({path:'work/qa/ai-analysis-mobile.png',fullPage:true});
 await page.getByRole('button',{name:'찾기에서 충돌·공백 분석 결과 보기',exact:true}).click();
 for(const [kind,label] of [['fusion','정보 융합'],['debate','AI 토론'],['analysis','충돌·공백 분석']]){
  const fetched=page.waitForResponse(r=>r.url().includes('/api/resources?')&&r.url().includes('aiKind='+kind));await page.locator('.library-sidebar .ai-result-category').filter({hasText:label}).click();await fetched;await page.locator('.resource-card').first().waitFor();assert.equal(await page.locator('.resource-card').count(),1);
  await page.locator('.resource-open').first().click();await page.getByRole('dialog',{name:'자료 상세'}).waitFor();assert.equal(await page.evaluate(()=>globalThis.aiPwned),undefined);await page.getByRole('button',{name:'닫기',exact:true}).click();
 }
 assert.equal((await(await fetch(base+'/api/resources')).json()).resources.length,5);
 if(process.env.GARDEN_SKIP_SCREENSHOTS!=='1')await page.screenshot({path:'work/qa/ai-result-categories-mobile.png',fullPage:true});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.locator('.main-nav').getByRole('button',{name:/공간/}).click();
 await page.reload({waitUntil:'domcontentloaded'});await page.getByRole('button',{name:'가장 최근 작업 이어보기'}).click();await page.locator('.finding-relation').waitFor();assert.equal(await page.locator('.finding-card').count(),3);
 history=await(await fetch(base+'/api/ai/runs')).json();assert.equal(history.runs.length,3);assert.ok(history.runs.every(r=>r.status==='completed'));assert.equal(errors.length,0,errors.join('\n'));
 console.log(JSON.stringify({oneSourceDebate:true,allResultsSaved:true,findCategories:true,actual3DNodeSelection:true,fusionSavedNode:true,debateQuotaFailure:true,resumeRemainingTurns:true,analysisThreeColors:true,evidenceVisible:true,reloadHistory:true,noScriptExecution:true,mobileOverflow:false,browserErrors:errors,provider:'explicit test-process double; no live Gemini call'}));
}finally{if(browser)await browser.close();server.kill('SIGTERM');await new Promise(r=>server.once('exit',r));await rm(dataDir,{recursive:true,force:true})}
