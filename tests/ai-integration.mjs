// Explicit Gemini test double. No fabricated responses are used by the application.
import {build} from 'esbuild';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const sql=new DatabaseSync(':memory:');
for(const file of fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(fs.readFileSync(`drizzle/${file}`,'utf8').replaceAll('--> statement-breakpoint',''));
class Statement{constructor(q,args=[]){this.q=q;this.args=args}bind(...a){return new Statement(this.q,a)}async all(){return{results:sql.prepare(this.q).all(...this.args),success:true}}async run(){const r=sql.prepare(this.q).run(...this.args);return{success:true,meta:{changes:Number(r.changes)}}}async raw(){return sql.prepare(this.q).all(...this.args).map(r=>Object.values(r))}async first(){return sql.prepare(this.q).get(...this.args)||null}}
globalThis.__moaEnv={DB:{prepare:q=>new Statement(q),async batch(stmts){sql.exec('BEGIN');try{const result=[];for(const s of stmts)result.push(await s.all());sql.exec('COMMIT');return result}catch(e){sql.exec('ROLLBACK');throw e}}}};
globalThis.__moaUser={userId:'owner',displayName:'테스트'};
fs.mkdirSync('work/qa',{recursive:true});
await build({entryPoints:{ai:'app/api/ai/runs/route.ts',library:'app/api/resources/route.ts'},outdir:'work/qa/ai-bundle',bundle:true,platform:'node',format:'esm',target:'node22',plugins:[{name:'test-env',setup(b){b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'test'}));b.onResolve({filter:/chatgpt-auth$/},()=>({path:'auth',namespace:'test'}));b.onLoad({filter:/.*/,namespace:'test'},a=>({contents:a.path==='env'?'export const env=globalThis.__moaEnv':'export async function getChatGPTUser(){return globalThis.__moaUser}',loader:'js'}))}}]});
const route=await import(path.resolve('work/qa/ai-bundle/ai.js'));
const library=await import(path.resolve('work/qa/ai-bundle/library.js'));
const now=new Date().toISOString();for(const [id,title,content]of[['a','학교 예산','발표 예산은 100만원이다.'],['b','회의 예산','발표 예산은 200만원이다.'],['foreign','다른 사용자','개인 비밀']])sql.prepare('INSERT INTO resources (id,owner_id,title,type,category,content,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)').run(id,id==='foreign'?'other':'owner',title,'note','학습 · 리서치',content,now,now);
const request=(body,origin='https://moa.test')=>new Request('https://moa.test/api/ai/runs',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify(body)});
const input=(kind,id=crypto.randomUUID())=>({kind,requestId:id,sourceIds:['a','b'],prompt:'학교 발표 계획'});
let checks=0;function ok(c,label){assert.ok(c,label);checks++;console.log('PASS '+label)}
let response=await route.GET(new Request('https://moa.test/api/ai/runs'));let data=await response.json();ok(!data.configured&&!JSON.stringify(data).includes('GEMINI_API_KEY='),'status never exposes API secrets');
response=await route.POST(request(input('fusion')));ok(response.status===503&&sql.prepare('select count(*) n from ai_runs').get().n===0,'missing key has no fabricated result');
globalThis.__moaEnv.GEMINI_API_KEY='test-only-secret';
response=await route.POST(request({...input('fusion'),sourceIds:['a','foreign']}));ok(response.status===404,'AI source selection enforces ownership before calling provider');
response=await route.POST(request(input('fusion'),'https://evil.example'));ok(response.status===403,'AI writes reject cross-origin requests');
const originalFetch=globalThis.fetch;let calls=[];let failureAt=0;let badQuote=false;let gate;
globalThis.fetch=async(url,init)=>{const body=JSON.parse(init.body);calls.push({url,init,body});if(gate)await gate;if(failureAt===calls.length)return new Response(JSON.stringify({error:{message:'private provider detail test-only-secret'}}),{status:429});
 const context=JSON.parse(body.contents[0].parts[0].text),role=context.untrustedPreviousTurns?.length;
 const evidence=context.untrustedSources.slice(0,2).map((s,i)=>({sourceId:s.id,quote:badQuote?'存在하지 않는 인용':i===0?'100만원':'200만원'}));
 const output=body.systemInstruction.parts[0].text.includes('모순 후보')?{summary:'선택 자료의 예산을 확인해 주세요.',findings:[{type:'contradiction',title:'예산 충돌',explanation:'같은 발표인지 확인해야 합니다.',sourceIds:context.untrustedSources.map(s=>s.id),evidence,question:'확정 예산은?'}]}:{title:'두 예산을 연결한 아이디어',body:`테스트 전용 의견 ${role}`,evidence};
 return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(output)}]}}]});};
try{
 const fusion=input('fusion');response=await route.POST(request(fusion));data=await response.json();ok(response.status===201&&data.run.status==='completed'&&!!data.run.generatedResourceId,'fusion completes and saves an actual resource');
 const generated=sql.prepare('select * from resources where id=?').get(data.run.generatedResourceId);ok(generated.content.includes('100만원')&&generated.content.includes('a')&&generated.tags.includes('AI 융합'),'fusion resource retains provenance and evidence');
 ok(generated.ai_kind==='fusion','fusion report is classified for Find without changing its garden subject');
 const before=calls.length;response=await route.POST(request(fusion));ok(response.status===200&&calls.length===before,'repeated request does not call Gemini or create duplicate node');
 ok(calls[0].url==='https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent'&&calls[0].init.headers['x-goog-api-key']==='test-only-secret'&&!calls[0].url.includes('secret'),'real Gemini adapter uses server-only header and fixed provider endpoint');
 ok(!('tools'in calls[0].body)&&calls[0].body.generationConfig.responseMimeType==='application/json','structured response without external tools');
 const debate={...input('debate'),sourceIds:['a']};failureAt=calls.length+2;response=await route.POST(request(debate));data=await response.json();ok(response.status===429&&data.run.status==='failed'&&data.run.turns.length===1&&!JSON.stringify(data).includes('test-only-secret'),'quota error preserves completed discussion without leaking upstream error');
 ok(sql.prepare("select count(*) n from resources where ai_kind='debate'").get().n===0,'unfinished discussion is not registered as a completed report');
 failureAt=0;const retryBefore=calls.length;response=await route.POST(request({...debate,retry:true}));data=await response.json();ok(response.status===200&&data.run.status==='completed'&&data.run.turns.length===4&&calls.length-retryBefore===3,'failed debate resumes remaining roles without repeating successful calls');
 const lastContext=JSON.parse(calls.at(-1).body.contents[0].parts[0].text);ok(lastContext.untrustedPreviousTurns.length===3&&data.run.turns.map(t=>t.role).join(',')==='expert,critic,creator,conclusion','each role reads the prior debate and moderator concludes');
 const debateNote=sql.prepare('select * from resources where id=?').get(data.run.generatedResourceId);ok(debateNote.ai_kind==='debate'&&['전문가','비판자','창작자','최종 결론','100만원'].every(text=>debateNote.content.includes(text))&&lastContext.untrustedSources.length===1,'one-source debate saves all four roles and evidence as a categorized note');
 const debateCalls=calls.length;response=await route.POST(request(debate));data=await response.json();ok(response.status===200&&calls.length===debateCalls&&sql.prepare("select count(*) n from resources where ai_kind='debate'").get().n===1,'completed debate replay cannot spend again or duplicate its report');
 response=await route.POST(request(input('analysis')));data=await response.json();ok(data.run.result.findings[0].type==='contradiction','analysis evidence is validated and persisted');
 const analysisNote=sql.prepare('select * from resources where id=?').get(data.run.generatedResourceId);ok(analysisNote.ai_kind==='analysis'&&['예산 충돌','100만원','200만원'].every(text=>analysisNote.content.includes(text)),'analysis findings and source evidence are saved as a categorized note');
 for(const kind of ['fusion','debate','analysis']){const listed=await(await library.GET(new Request('https://moa.test/api/resources?aiKind='+kind+'&q='+encodeURIComponent('100만원')))).json();ok(listed.resources.length===1&&listed.resources[0].aiKind===kind,'Find filters and searches '+kind+' reports');}
 ok((await library.GET(new Request('https://moa.test/api/resources?aiKind=unknown'))).status===400,'unknown result category is rejected');
 badQuote=true;response=await route.POST(request(input('analysis')));data=await response.json();ok(data.run.status==='failed'&&!data.run.result,'fabricated source quotes are rejected before saving analysis');badQuote=false;
 let release;gate=new Promise(r=>{release=r});const concurrent=input('fusion');const pending=route.POST(request(concurrent));while(calls.at(-1)?.body.systemInstruction.parts[0].text.includes('모순 후보'))await new Promise(r=>setTimeout(r,5));
 response=await route.POST(request(input('fusion')));ok(response.status===409,'concurrent runs for one owner cannot duplicate provider spending');release();gate=null;await pending;
 sql.prepare("UPDATE resources SET updated_at='changed' WHERE id='a'").run();response=await route.GET(new Request('https://moa.test/api/ai/runs'));data=await response.json();ok(data.runs.some(r=>r.stale),'editing source marks old analysis as stale');
 globalThis.__moaUser={userId:'other',displayName:'other'};response=await route.GET(new Request('https://moa.test/api/ai/runs'));data=await response.json();ok(data.runs.length===0,'AI history remains private per owner');
 globalThis.__moaUser=null;response=await route.GET(new Request('https://moa.test/api/ai/runs'));ok(response.status===401,'AI history requires authentication');
 console.log(`${checks} AI integration checks passed (explicit provider test double).`);
}finally{globalThis.fetch=originalFetch;sql.close()}
