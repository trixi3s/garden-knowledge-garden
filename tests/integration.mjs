import {build} from 'esbuild';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const sql=new DatabaseSync(':memory:');
for(const file of fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(fs.readFileSync(`drizzle/${file}`,'utf8').replaceAll('--> statement-breakpoint',''));
class Statement{
 constructor(query,params=[]){this.query=query;this.params=params;}
 bind(...args){return new Statement(this.query,args)}
 async all(){return {results:sql.prepare(this.query).all(...this.params),success:true,meta:{}}}
 async run(){const r=sql.prepare(this.query).run(...this.params);return {success:true,meta:{changes:Number(r.changes),last_row_id:Number(r.lastInsertRowid)}}}
 async raw(){return sql.prepare(this.query).all(...this.params).map(row=>Object.values(row));}
 async first(){return sql.prepare(this.query).get(...this.params)||null}
}
const objects=new Map();
globalThis.__moaEnv={DB:{prepare:q=>new Statement(q),batch:stmts=>Promise.all(stmts.map(s=>s.all()))},BUCKET:{async put(k,body){objects.set(k,new Uint8Array(body))},async get(k){const data=objects.get(k);return data?{body:data}:null},async delete(k){objects.delete(k)}}};
globalThis.__moaUser={userId:'test-owner',displayName:'테스트 사용자',email:'test@example.com',fullName:null};
fs.mkdirSync('work/qa',{recursive:true});
await build({entryPoints:['app/api/resources/route.ts','app/api/resources/[id]/route.ts','app/api/resources/[id]/file/route.ts','app/api/demo/route.ts','app/api/export/route.ts'],outdir:'work/qa/bundle',outbase:'app/api',bundle:true,platform:'node',format:'esm',target:'node22',packages:'bundle',plugins:[{name:'test-bindings',setup(b){b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'test'}));b.onResolve({filter:/chatgpt-auth$/},()=>({path:'auth',namespace:'test'}));b.onLoad({filter:/.*/,namespace:'test'},args=>({contents:args.path==='env'?'export const env=globalThis.__moaEnv;':'export async function getChatGPTUser(){return globalThis.__moaUser}',loader:'js'}))}}]});
const library=await import(path.resolve('work/qa/bundle/resources/route.js'));
const item=await import(path.resolve('work/qa/bundle/resources/[id]/route.js'));
const fileRoute=await import(path.resolve('work/qa/bundle/resources/[id]/file/route.js'));
const demo=await import(path.resolve('work/qa/bundle/demo/route.js'));
const exportRoute=await import(path.resolve('work/qa/bundle/export/route.js'));
const req=(method='GET',body,url='https://moa.test/api/resources')=>new Request(url,{method,...(body?{body}:{}),headers:body instanceof FormData?{Origin:'https://moa.test'}:body?{'Content-Type':'application/json',Origin:'https://moa.test'}:{}});
const ctx=id=>({params:Promise.resolve({id})});let checks=0;
function ok(condition,label){assert.ok(condition,label);console.log(`PASS ${label}`);checks++;}
globalThis.__moaUser=null;ok((await library.GET(req())).status===401,'anonymous requests rejected');globalThis.__moaUser={userId:'test-owner',displayName:'테스트',email:'test@example.com'};
const form=new FormData();Object.entries({type:'note',title:'발표 준비',content:'검색전용단서: 백엔드와 데이터베이스 연결 확인',tags:'발표, 테스트, 발표',notes:'나의 기억',category:'프로젝트 · 업무'}).forEach(([k,v])=>form.set(k,v));
let res=await library.POST(req('POST',form)),data=await res.json();ok(res.status===201,'create note');const id=data.resource.id;ok(data.resource.tags.length===2,'deduplicate tags');
res=await library.GET(req('GET',null,'https://moa.test/api/resources?q='+encodeURIComponent('검색전용단서')));data=await res.json();ok(res.status===200&&data.resources.length===1,'search extracted body through real SQLite');
res=await library.GET(req('GET',null,'https://moa.test/api/resources?q='+encodeURIComponent('%')));data=await res.json();ok(res.status===200&&data.resources.length===0,'literal wildcard search is escaped');
res=await item.PATCH(req('PATCH',JSON.stringify({title:'수정된 제목',content:'수정된 본문 단서',pinned:true,category:'학습 · 리서치'})),ctx(id));data=await res.json();ok(res.status===200&&data.resource.pinned&&data.resource.content==='수정된 본문 단서','edit content category title and pin');
res=await library.GET(req('GET',null,'https://moa.test/api/resources?pinned=1'));data=await res.json();ok(data.resources.length===1,'filter pinned resources');
globalThis.__moaUser={userId:'other-owner',displayName:'다른 사용자',email:'other@example.com'};
res=await library.GET(req());data=await res.json();ok(data.resources.length===0,'library isolated per user');ok((await item.GET(req(),ctx(id))).status===404,'other user cannot read detail');ok((await item.PATCH(req('PATCH',JSON.stringify({title:'변조'})),ctx(id))).status===404,'other user cannot edit');ok((await item.DELETE(req('DELETE'),ctx(id))).status===404,'other user cannot delete');
globalThis.__moaUser={userId:'test-owner',displayName:'테스트',email:'test@example.com'};
res=await library.POST(new Request('https://moa.test/api/resources',{method:'POST',headers:{Origin:'https://evil.example'},body:new FormData()}));ok(res.status===403,'cross origin writes rejected');
const upload=new FormData();upload.set('type','document');upload.set('title','원본 파일');upload.set('content','파일본문 검색단서');upload.set('file',new File(['문서내용'],'sample.txt',{type:'text/plain'}));res=await library.POST(req('POST',upload));data=await res.json();ok(res.status===201&&data.resource.hasFile,'file metadata and original stored');const fileId=data.resource.id;res=await fileRoute.GET(req(),ctx(fileId));ok(res.status===200&&(await res.text())==='문서내용','original file retrieval');
globalThis.__moaUser={userId:'other-owner',displayName:'다른 사용자',email:'other@example.com'};ok((await fileRoute.GET(req(),ctx(fileId))).status===404,'original file protected by ownership');globalThis.__moaUser={userId:'test-owner',displayName:'테스트',email:'test@example.com'};
const invalid=new FormData();invalid.set('type','image');invalid.set('file',new File(['<script>'],'bad.svg',{type:'image/svg+xml'}));ok((await library.POST(req('POST',invalid))).status===400,'unsupported file types rejected');
const badLink=new FormData();badLink.set('type','link');badLink.set('url','http://127.0.0.1/secret');ok((await library.POST(req('POST',badLink))).status===400,'private link targets rejected');
res=await exportRoute.GET();data=await res.json();ok(data.resources.length===2&&data.resources.every(r=>!('ownerId'in r)&&!('fileKey'in r)),'export includes own data without storage keys');
res=await demo.POST(req('POST'));data=await res.json();ok(data.added===8,'sample resources added on explicit action');res=await demo.POST(req('POST'));data=await res.json();ok(data.added===0,'sample import avoids duplication');
res=await item.DELETE(req('DELETE'),ctx(fileId));ok(res.status===200&&objects.size===0,'delete removes original file');res=await item.GET(req(),ctx(fileId));ok(res.status===404,'deleted file record absent');
res=await item.DELETE(req('DELETE'),ctx(id));ok(res.status===200,'delete note');

const autoNote=new FormData();autoNote.set('type','auto');autoNote.set('text','통합 입력창에서 적은 생각');res=await library.POST(req('POST',autoNote));data=await res.json();ok(res.status===201&&data.resource.type==='note'&&data.resource.content==='통합 입력창에서 적은 생각','unified input detects note');await item.DELETE(req('DELETE'),ctx(data.resource.id));
const originalFetch=globalThis.fetch;
try{
 globalThis.fetch=async()=>new Response('<html><title>자동 링크 제목</title><body>통합 링크 본문</body></html>',{headers:{'Content-Type':'text/html'}});
 const autoLink=new FormData();autoLink.set('type','auto');autoLink.set('text','www.example.com/article');res=await library.POST(req('POST',autoLink));data=await res.json();ok(res.status===201&&data.resource.type==='link'&&data.resource.url==='https://www.example.com/article'&&data.resource.title==='자동 링크 제목','unified input detects and normalizes web link');await item.DELETE(req('DELETE'),ctx(data.resource.id));
}finally{globalThis.fetch=originalFetch}
for(const fixture of [{name:'Mixed.PDF',kind:'document'},{name:'Mixed.XLSX',kind:'sheet'},{name:'Mixed.PNG',kind:'image'}]){
 const f=new FormData();f.set('type','auto');f.set('text','모든 파일에 함께 남기는 메모');f.set('file',new File(['data'],fixture.name));res=await library.POST(req('POST',f));data=await res.json();ok(res.status===201&&data.resource.type===fixture.kind&&data.resource.notes==='모든 파일에 함께 남기는 메모',`unified upload detects ${fixture.kind} and keeps shared memo`);await item.DELETE(req('DELETE'),ctx(data.resource.id));
}
const autoInvalid=new FormData();autoInvalid.set('type','auto');autoInvalid.set('file',new File(['data'],'video.mov'));ok((await library.POST(req('POST',autoInvalid))).status===400,'unified upload rejects unsupported files');
const autoEmpty=new FormData();autoEmpty.set('type','auto');ok((await library.POST(req('POST',autoEmpty))).status===400,'unified input rejects empty submissions');

const retryId=crypto.randomUUID();const retryForm=()=>{const f=new FormData();f.set('type','auto');f.set('requestId',retryId);f.set('text','재시도 중복 방지 본문');return f};
res=await library.POST(req('POST',retryForm()));data=await res.json();ok(res.status===201&&data.resource.id===retryId,'client request key identifies the saved resource');
res=await library.POST(req('POST',retryForm()));data=await res.json();ok(res.status===200&&data.resource.id===retryId,'lost response retry returns the saved resource without duplication');
res=await library.GET(req('GET',null,'https://moa.test/api/resources?q='+encodeURIComponent('재시도 중복 방지')));data=await res.json();ok(data.resources.length===1,'a repeated import creates one record');await item.DELETE(req('DELETE'),ctx(retryId));
const markdown=new FormData();markdown.set('type','auto');markdown.set('file',new File(['# Markdown 제목\n<script>alert(1)</script>\n유니코드 검색단서'],'직접-작성.md',{type:'text/markdown'}));markdown.set('content','# Markdown 제목\n<script>alert(1)</script>\n유니코드 검색단서');res=await library.POST(req('POST',markdown));data=await res.json();ok(res.status===201&&data.resource.type==='document'&&data.resource.content.includes('<script>'),'markdown is stored as untrusted text');const mdId=data.resource.id;res=await fileRoute.GET(req(),ctx(mdId));ok(res.headers.get('Content-Type')==='text/plain'&&res.headers.get('X-Content-Type-Options')==='nosniff','markdown original cannot execute as HTML');await item.DELETE(req('DELETE'),ctx(mdId));
console.log(`${checks} integration checks passed.`);
