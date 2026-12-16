import {DatabaseSync} from 'node:sqlite';
import {mkdir,readFile,writeFile,rename,unlink,readdir} from 'node:fs/promises';
import {createHash,randomUUID} from 'node:crypto';
import path from 'node:path';
export async function createLocalBindings({dataDir,migrationsDir}){
 await mkdir(dataDir,{recursive:true});const objectDir=path.join(dataDir,'objects');await mkdir(objectDir,{recursive:true});
 const sql=new DatabaseSync(path.join(dataDir,'library.sqlite'));sql.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
 sql.exec('CREATE TABLE IF NOT EXISTS __moa_migrations (name TEXT PRIMARY KEY, hash TEXT NOT NULL)');
 for(const name of (await readdir(migrationsDir)).filter(n=>n.endsWith('.sql')).sort()){
  const content=await readFile(path.join(migrationsDir,name),'utf8'),hash=createHash('sha256').update(content).digest('hex');
  const applied=sql.prepare('SELECT hash FROM __moa_migrations WHERE name=?').get(name);
  if(applied){if(applied.hash!==hash)throw new Error('An applied migration was modified. Restore the original migration before starting.');continue;}
  sql.exec('BEGIN IMMEDIATE');try{sql.exec(content.replaceAll('--> statement-breakpoint',''));sql.prepare('INSERT INTO __moa_migrations(name,hash) VALUES (?,?)').run(name,hash);sql.exec('COMMIT')}catch(e){sql.exec('ROLLBACK');throw e}
 }
 class Statement{
  constructor(query,params=[]){this.query=query;this.params=params}
  bind(...params){return new Statement(this.query,params)}
  async all(){return {results:sql.prepare(this.query).all(...this.params),success:true,meta:{}}}
  async run(){const r=sql.prepare(this.query).run(...this.params);return {success:true,meta:{changes:Number(r.changes),last_row_id:Number(r.lastInsertRowid)}}}
  async raw(){const statement=sql.prepare(this.query);statement.setReturnArrays(true);return statement.all(...this.params)}
  async first(column){const row=sql.prepare(this.query).get(...this.params)||null;return column&&row?row[column]:row}
 }
 const location=key=>path.join(objectDir,createHash('sha256').update(String(key)).digest('hex'));
 return {
  DB:{prepare:query=>new Statement(query),batch:async statements=>{sql.exec('BEGIN');try{const out=[];for(const s of statements)out.push(await s.all());sql.exec('COMMIT');return out}catch(e){sql.exec('ROLLBACK');throw e}}},
  BUCKET:{
   async put(key,body){const target=location(key),temp=path.join(objectDir,`.pending-${randomUUID()}`);try{await writeFile(temp,new Uint8Array(body),{mode:0o600});await rename(temp,target)}catch(e){await unlink(temp).catch(()=>{});throw e}},
   async get(key){try{return {body:new Uint8Array(await readFile(location(key)))}}catch(e){if(e.code==='ENOENT')return null;throw e}},
   async delete(key){await unlink(location(key)).catch(e=>{if(e.code!=='ENOENT')throw e})},
  },close:()=>sql.close(),
 };
}
