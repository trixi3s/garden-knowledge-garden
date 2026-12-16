import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createImportJob,transitionJob,retryableJobs,queueCounts,restoreImportJob} from '../lib/import-queue.ts';
test('a new text job starts queued with a stable idempotency key',()=>{
 const j=createImportJob({id:'fixed-id',ownerId:'owner',text:'직접 쓴 마크다운 **메모**',title:'텍스트',tags:''});assert.equal(j.status,'queued');assert.equal(j.id,'fixed-id');assert.equal(j.attempts,0);assert.equal(j.text,'직접 쓴 마크다운 **메모**');
});
test('the actual processing stages lead to a completed resource',()=>{
 let j=createImportJob({id:'fixed-id',ownerId:'owner',text:'내용',title:'',tags:''});j=transitionJob(j,{status:'reading'});j=transitionJob(j,{status:'saving'});j=transitionJob(j,{status:'completed',resourceId:'resource-id'});assert.equal(j.status,'completed');assert.equal(j.resourceId,'resource-id');assert.equal(j.attempts,1);
});
test('a failed job keeps its text and key across retry',()=>{
 let j=createImportJob({id:'fixed-id',ownerId:'owner',text:'유실되면 안 되는 내용',title:'',tags:''});j=transitionJob(j,{status:'reading'});j=transitionJob(j,{status:'failed',error:'네트워크 오류'});j=transitionJob(j,{status:'queued'});j=transitionJob(j,{status:'reading'});assert.equal(j.id,'fixed-id');assert.equal(j.text,'유실되면 안 되는 내용');assert.equal(j.attempts,2);assert.equal(j.error,'');
});
test('completed jobs cannot be retried or accidentally overwritten',()=>{
 let j=createImportJob({id:'done',ownerId:'owner',text:'내용',title:'',tags:''});j=transitionJob(transitionJob(transitionJob(j,{status:'reading'}),{status:'saving'}),{status:'completed',resourceId:'saved'});assert.throws(()=>transitionJob(j,{status:'queued'}));assert.throws(()=>transitionJob(j,{status:'failed',error:'stale error'}));
});
test('failure-only retries exclude completed and running jobs',()=>{
 const make=(id:string)=>createImportJob({id,ownerId:'owner',text:'내용',title:'',tags:''});const a=transitionJob(transitionJob(make('a'),{status:'reading'}),{status:'failed',error:'실패'});const b=transitionJob(make('b'),{status:'reading'});const c=make('c');assert.deepEqual(retryableJobs([a,b,c]).map(j=>j.id),['a']);assert.deepEqual(queueCounts([a,b,c]),{total:3,queued:1,reading:1,saving:0,completed:0,failed:1});
});
test('restoring interrupted work marks it failed instead of silently resending',()=>{
 const original=transitionJob(createImportJob({id:'interrupted',ownerId:'owner',text:'복구할 내용',title:'',tags:''}),{status:'reading'});const restored=restoreImportJob(original);assert.equal(restored.status,'failed');assert.equal(restored.id,original.id);assert.match(restored.error,/중단/);assert.equal(restored.text,original.text);
});
test('completed metadata does not retain a redundant original file',()=>{
 const f=new File(['# Markdown\n보관할 내용'],'memo.md',{type:'text/markdown'});let j=createImportJob({id:'md',ownerId:'owner',file:f,text:'나의 메모',title:'',tags:''});j=transitionJob(transitionJob(transitionJob(j,{status:'reading'}),{status:'saving'}),{status:'completed',resourceId:'md'});assert.equal(j.file,undefined);assert.equal(j.label,'memo.md');
});
