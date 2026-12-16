import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {mkdtemp,rm} from 'node:fs/promises';
import {spawn} from 'node:child_process';

const dataDir=await mkdtemp(path.join(os.tmpdir(),'garden-http-'));
const probe=http.createServer();
await new Promise((resolve,reject)=>{probe.once('error',reject);probe.listen(0,'127.0.0.1',resolve)});
const port=probe.address().port;
await new Promise(resolve=>probe.close(resolve));
const base=`http://127.0.0.1:${port}`;
const server=spawn(process.execPath,['dist-local/server.mjs'],{
  env:{...process.env,PORT:String(port),MOA_BIND_ADDRESS:'127.0.0.1',MOA_DATA_DIR:dataDir,GEMINI_API_KEY:''},
  stdio:['ignore','ignore','pipe'],
});
let log='',spawnError;
server.stderr.on('data',chunk=>{log=(log+chunk.toString()).slice(-4000)});
server.once('error',error=>{spawnError=error});
const exited=new Promise(resolve=>server.once('exit',resolve));
try{
  let ready=false;
  for(let i=0;i<100;i++){
    if(spawnError)throw spawnError;
    if(server.exitCode!==null)throw new Error('Isolated server exited: '+log);
    try{if((await fetch(base+'/api/health')).ok){ready=true;break}}catch{}
    await new Promise(resolve=>setTimeout(resolve,100));
  }
  if(!ready)throw new Error('Isolated server did not become ready.');
  const test=spawn(process.execPath,['--test','tests/local-http.test.mjs'],{
    env:{...process.env,MOA_TEST_URL:base},stdio:'inherit',
  });
  const code=await new Promise((resolve,reject)=>{test.once('error',reject);test.once('exit',resolve)});
  if(code!==0)process.exitCode=code||1;
}finally{
  if(server.exitCode===null){
    server.kill('SIGTERM');
    let timer;
    await Promise.race([exited,new Promise(resolve=>{timer=setTimeout(()=>{server.kill('SIGKILL');resolve()},2000)})]);
    clearTimeout(timer);
    await exited;
  }
  await rm(dataDir,{recursive:true,force:true});
}
