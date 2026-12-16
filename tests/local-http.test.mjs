import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
const base=process.env.MOA_TEST_URL||'http://127.0.0.1:8787';
test('local backend serves its persistent DB and rejects cross-origin writes',async()=>{
 const health=await fetch(base+'/api/health');assert.equal(health.status,200);assert.equal((await health.json()).ok,true);
 const blocked=await fetch(base+'/api/resources',{method:'POST',headers:{Origin:'https://untrusted.example'},body:new FormData()});assert.equal(blocked.status,403);
 const rebind=await new Promise((resolve,reject)=>http.get(base+'/api/health',{headers:{Host:'attacker.example'}},response=>{response.resume();resolve(response.statusCode)}).on('error',reject));assert.equal(rebind,403);
});
test('Markdown survives real HTTP storage, query, retry and download',async()=>{
 const requestId=crypto.randomUUID();const form=()=>{const f=new FormData();f.set('type','auto');f.set('requestId',requestId);f.set('text','원본과 함께 남기는 메모');f.set('content','# 나의 Markdown\n실제HTTP검색단서 <script>globalThis.pwned=true</script>');f.set('file',new File(['# 나의 Markdown\n실제HTTP검색단서 <script>globalThis.pwned=true</script>'],'실제자료.md',{type:'text/markdown'}));return f};
 try{
  let r=await fetch(base+'/api/resources',{method:'POST',body:form()});assert.equal(r.status,201);const d=await r.json();assert.equal(d.resource.id,requestId);
  r=await fetch(base+'/api/resources',{method:'POST',body:form()});assert.equal(r.status,200);
  r=await fetch(base+'/api/resources?q='+encodeURIComponent('실제HTTP검색단서'));assert.equal((await r.json()).resources.length,1);
  r=await fetch(base+'/api/resources/'+requestId+'/file');assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'text/plain');assert.match(await r.text(),/실제HTTP검색단서/);
  r=await fetch(base+'/api/resources?q='+encodeURIComponent("' OR 1=1 --"));assert.equal((await r.json()).resources.length,0);
 }finally{await fetch(base+'/api/resources/'+requestId,{method:'DELETE'})}
});
test('the local page includes an execution policy and browser isolation headers',async()=>{
 const r=await fetch(base);assert.equal(r.status,200);assert.match(r.headers.get('Content-Security-Policy'),/object-src 'none'/);assert.equal(r.headers.get('X-Content-Type-Options'),'nosniff');assert.match(await r.text(),/Garden/);
});
