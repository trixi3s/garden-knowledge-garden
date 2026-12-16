import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,copyFile,rm} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {createLocalBindings} from '../standalone/storage.mjs';

test('existing AI reports become searchable notes once, keeping source data and deleted notes intact',async()=>{
 const root=await mkdtemp(path.join(os.tmpdir(),'garden-ai-library-')),legacyDir=path.join(root,'legacy');
 let env;
 try{
  await mkdir(legacyDir);
  for(const file of ['0000_open_liz_osborn.sql','0001_slim_the_initiative.sql'])await copyFile(path.resolve('drizzle',file),path.join(legacyDir,file));
  env=await createLocalBindings({dataDir:root,migrationsDir:legacyDir});
  const time='2026-12-01T00:00:00.000Z',sources=[{id:'source',title:'발표 계획',text:'예산 100만원',updatedAt:time}];
  await env.DB.prepare('INSERT INTO resources (id,owner_id,title,type,category,content,notes,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)').bind('kept-fusion','owner','수정한 융합','note','프로젝트 · 업무','사용자가 수정한 원문','수정 메모',time,time).run();
  const turns=['expert','critic','creator','conclusion'].map(role=>({role,body:role+' 검토 내용',evidence:[{sourceId:'source',quote:'100만원'}]}));
  const insert=async(id,kind,status,result,generated=null)=>env.DB.prepare('INSERT INTO ai_runs (id,owner_id,kind,status,sources,prompt,model,step,turns,result,generated_resource_id,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(id,'owner',kind,status,JSON.stringify(sources),'검토 질문','test-model','완료',JSON.stringify(kind==='debate'?turns:[]),result?JSON.stringify(result):null,generated,time,time).run();
  await insert('old-fusion','fusion','completed',{title:'원래 제목',body:'원래 본문'},'kept-fusion');
  await insert('deleted-fusion','fusion','completed',{title:'삭제함',body:'삭제한 자료'},'deleted-note');
  await insert('old-debate','debate','completed',{title:'토론 결론',body:'최종 결론',evidence:turns[3].evidence});
  await insert('old-analysis','analysis','completed',{summary:'예산 검토',findings:[{type:'gap',title:'승인자 공백',explanation:'승인 기록이 부족합니다.',question:'누가 승인하나요?',sourceIds:['source'],evidence:turns[0].evidence}]});
  await insert('failed-debate','debate','failed',null);
  env.close();env=await createLocalBindings({dataDir:root,migrationsDir:path.resolve('drizzle')});
  const notes=(await env.DB.prepare('SELECT * FROM resources ORDER BY id').all()).results;
  assert.equal(notes.length,3);
  const fusion=notes.find(r=>r.id==='kept-fusion');assert.equal(fusion.ai_kind,'fusion');assert.equal(fusion.content,'사용자가 수정한 원문');assert.equal(fusion.updated_at,time);assert.equal(fusion.category,'프로젝트 · 업무');
  const debate=notes.find(r=>r.ai_kind==='debate');assert.equal(debate.title,'토론 결론');assert.match(debate.content,/전문가/);assert.match(debate.content,/비판자/);assert.match(debate.content,/창작자/);assert.match(debate.content,/최종 결론/);assert.match(debate.content,/100만원/);assert.match(debate.content,/발표 계획/);
  const analysis=notes.find(r=>r.ai_kind==='analysis');assert.match(analysis.content,/승인자 공백/);assert.match(analysis.content,/누가 승인하나요/);assert.match(analysis.content,/100만원/);
  assert.equal((await env.DB.prepare("SELECT generated_resource_id FROM ai_runs WHERE id='old-debate'").first()).generated_resource_id,debate.id);
  env.close();env=await createLocalBindings({dataDir:root,migrationsDir:path.resolve('drizzle')});
  assert.equal((await env.DB.prepare('SELECT count(*) n FROM resources').first()).n,3);
  await env.DB.prepare('DELETE FROM resources WHERE id=?').bind(debate.id).run();
  env.close();env=await createLocalBindings({dataDir:root,migrationsDir:path.resolve('drizzle')});
  assert.equal((await env.DB.prepare('SELECT count(*) n FROM resources').first()).n,2,'a deliberately deleted report is not recreated on startup');
 }finally{env?.close();await rm(root,{recursive:true,force:true})}
});
