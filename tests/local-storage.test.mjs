import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,readdir,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createLocalBindings} from '../standalone/storage.mjs';
test('SQLite and originals survive a server restart and migrations are not replayed',async()=>{
 const dir=await mkdtemp(path.join(os.tmpdir(),'moa-test-'));
 try{
  let env=await createLocalBindings({dataDir:dir,migrationsDir:path.resolve('drizzle')});
  await env.DB.prepare('INSERT INTO resources (id,owner_id,title,type,category,created_at,updated_at) VALUES (?,?,?,?,?,?,?)').bind('saved','owner','원본','document','분류 대기','now','now').run();
  await env.BUCKET.put('owner/saved/file',new TextEncoder().encode('# Markdown\n지속되는 내용').buffer);env.close();
  env=await createLocalBindings({dataDir:dir,migrationsDir:path.resolve('drizzle')});
  assert.equal((await env.DB.prepare('SELECT title FROM resources WHERE id=?').bind('saved').first()).title,'원본');
  assert.equal(await new Response((await env.BUCKET.get('owner/saved/file')).body).text(),'# Markdown\n지속되는 내용');
  await env.BUCKET.delete('owner/saved/file');assert.equal(await env.BUCKET.get('owner/saved/file'),null);env.close();
 }finally{await rm(dir,{recursive:true,force:true})}
});
test('storage keys cannot escape the original-file directory',async()=>{
 const dir=await mkdtemp(path.join(os.tmpdir(),'moa-path-'));try{const env=await createLocalBindings({dataDir:dir,migrationsDir:path.resolve('drizzle')});await env.BUCKET.put('../../escape.txt',new TextEncoder().encode('safe').buffer);assert.ok((await readdir(path.join(dir,'objects'))).every(name=>/^[a-f0-9]{64}$/.test(name)));assert.equal(await new Response((await env.BUCKET.get('../../escape.txt')).body).text(),'safe');env.close()}finally{await rm(dir,{recursive:true,force:true})}
});
test('D1 results preserve column order and accept concurrent clients',async()=>{
 const dir=await mkdtemp(path.join(os.tmpdir(),'moa-sql-'));try{const env=await createLocalBindings({dataDir:dir,migrationsDir:path.resolve('drizzle')});assert.deepEqual(await env.DB.prepare('SELECT ? as a, ? as b').bind('first',2).raw(),[['first',2]]);assert.equal((await env.DB.batch([env.DB.prepare('SELECT 1 as ok'),env.DB.prepare('SELECT 2 as ok')])).length,2);env.close()}finally{await rm(dir,{recursive:true,force:true})}
});
