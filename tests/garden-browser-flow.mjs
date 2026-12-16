import {chromium}from'playwright';import {spawn}from'node:child_process';import {mkdtemp,rm,mkdir}from'node:fs/promises';import path from'node:path';import assert from'node:assert/strict';
await mkdir(path.resolve('work/qa'),{recursive:true});
const directory=await mkdtemp(path.resolve('work/qa/garden-')),base='http://127.0.0.1:8799',out=path.resolve(process.env.GARDEN_QA_OUTPUT||'work/qa');
await mkdir(out,{recursive:true});
const server=spawn(process.execPath,['dist-local/server.mjs'],{env:{...process.env,PORT:'8799',MOA_DATA_DIR:directory,GEMINI_API_KEY:''},stdio:'ignore'});let browser;
const cats=['디자인 · 영감','프로젝트 · 업무','학습 · 리서치','일상 · 기록','여행 · 장소','분류 대기'],names=['코스모스','해바라기','아이리스','데이지','튤립','초롱꽃'];let counts=[0,0,0,0,0,0];
async function add(i){const f=new FormData();f.set('type','auto');f.set('title',`정원 테스트 ${names[i]} ${counts[i]+1}`);f.set('text','성장 단계 검증용 자료');f.set('category',cats[i]);const r=await fetch(base+'/api/resources',{method:'POST',body:f});assert.equal(r.status,201);counts[i]++}
try{
 for(let i=0;i<80;i++){try{if((await fetch(base+'/api/health')).ok)break}catch{}if(i===79)throw new Error('Garden test server failed');await new Promise(r=>setTimeout(r,100))}
 browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||undefined,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:1100},reducedMotion:'reduce'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>localStorage.setItem('garden:onboarding:v1','done'));
 await page.goto(base+'/#space',{waitUntil:'domcontentloaded'});await page.locator('.space-canvas canvas').waitFor();assert.equal(await page.locator('.cluster-label').count(),6);
 for(let i=0;i<6;i++)await page.getByRole('button',{name:`${cats[i]}, ${names[i]}, 자료 0개, 새싹`,exact:true}).waitFor();
 await page.locator('.space-canvas-wrap').screenshot({path:out+'/garden-empty-sprouts.png'});
 // A real upload and return to Space exercise the existing save and selection callbacks.
 await page.locator('.main-nav').getByRole('button',{name:'넣기',exact:true}).click();await page.getByRole('textbox',{name:'텍스트 직접 작성 또는 링크'}).fill('학습 자료 성장 검증');await page.locator('.unified-submit:not([disabled])').click();await page.locator('.job-completed').waitFor();counts[2]++;
 await page.locator('.main-nav').getByRole('button',{name:/공간/}).click();await page.getByRole('button',{name:`${cats[2]}, ${names[2]}, 자료 1개, 줄기 성장`,exact:true}).waitFor();
 const stages=[0,1,2,4,8,12];for(let i=0;i<6;i++)while(counts[i]<stages[i])await add(i);
 await page.reload({waitUntil:'domcontentloaded'});await page.locator('.space-canvas canvas').waitFor();
 for(let i=0;i<6;i++){const stage=stages[i]===0?'새싹':stages[i]===1?'줄기 성장':stages[i]<4?'꽃봉오리':stages[i]<8?'개화':'만개';await page.getByRole('button',{name:`${cats[i]}, ${names[i]}, 자료 ${stages[i]}개, ${stage}`,exact:true}).waitFor()}
 await page.locator('.space-canvas-wrap').screenshot({path:out+'/garden-growth-stages.png'});
 for(let i=0;i<6;i++)while(counts[i]<8)await add(i);await page.reload({waitUntil:'domcontentloaded'});await page.locator('.space-canvas canvas').waitFor();
 for(let i=0;i<6;i++)await page.getByRole('button',{name:`${cats[i]}, ${names[i]}, 자료 ${counts[i]}개, 만개`,exact:true}).waitFor();
 await page.locator('.space-canvas-wrap').screenshot({path:out+'/garden-category-blooms.png'});
 const resource=page.locator('.flower-node-label').first();await resource.focus();await resource.press('Enter');await page.locator('.lab-source-row input:checked').waitFor();assert.equal(await page.locator('.lab-source-row input:checked').count(),1);
 await page.setViewportSize({width:390,height:844});await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.locator('.space-canvas-wrap').screenshot({path:out+'/garden-category-mobile.png'});
 const boxes=await Promise.all((await page.locator('.cluster-label').all()).map(b=>b.boundingBox()));for(let a=0;a<boxes.length;a++)for(let b=a+1;b<boxes.length;b++){const x=Math.min(boxes[a].x+boxes[a].width,boxes[b].x+boxes[b].width)-Math.max(boxes[a].x,boxes[b].x),y=Math.min(boxes[a].y+boxes[a].height,boxes[b].y+boxes[b].height)-Math.max(boxes[a].y,boxes[b].y);assert.ok(x<=1||y<=1,'mobile category labels must not overlap')}
 assert.deepEqual(errors,[]);console.log(JSON.stringify({emptyCategories:6,distinctFlowers:6,growthStages:true,realUploadGrowsCategory:true,sourceSelection:true,mobileOverflow:false,errors,storage:'isolated temporary DB; no Gemini calls'}));
}finally{if(browser)await browser.close();if(server.exitCode===null){server.kill('SIGTERM');await new Promise(r=>server.once('exit',r))}await rm(directory,{recursive:true,force:true})}
