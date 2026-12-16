import {execFileSync} from 'node:child_process';
import {readFileSync,statSync} from 'node:fs';
import path from 'node:path';

// Report only file names and rule names. Never print a matched credential.
const git=(...args)=>execFileSync('git',args,{maxBuffer:64*1024*1024,stdio:['ignore','pipe','pipe']});
const rules=[
  ['Google API key',/AIza[0-9A-Za-z_-]{30,}/],
  ['GitHub token',/(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{30,})/],
  ['Private key',/-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/],
  ['AWS access key',/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],
  ['Credential-shaped value',/\bAQ\.[A-Za-z0-9_-]{35,}/],
];
const privatePath=name=>name.split('/').some(part=>
  part==='data'||part==='node_modules'||part==='dist-local'||part==='dist'||
  (part.startsWith('.env')&&part!=='.env.example')||part.startsWith('.dev.vars')||
  /\.(?:pem|key|p12|pfx|sqlite(?:3)?(?:-.*)?|db(?:-shm|-wal)?)$/i.test(part));
const failures=[];
function inspect(name,buffer){
  if(privatePath(name))failures.push(`${name}: private runtime or credential file`);
  const text=buffer.toString('utf8');
  for(const [label,pattern]of rules)if(pattern.test(text))failures.push(`${name}: ${label}`);
  for(const match of text.matchAll(/\b(?:GEMINI_API_KEY|GOOGLE_API_KEY)\s*[:=]\s*["']?([A-Za-z0-9_-]{20,})/g)){
    if(!match[1].startsWith('test-only-'))failures.push(`${name}: non-empty embedded AI credential`);
  }
}
const names=[...new Set(git('ls-files','--cached','--others','--exclude-standard','-z').toString().split('\0').filter(Boolean))];
let files=0,blobs=0;
for(const name of names){
  try{if(statSync(name).isFile()){inspect(name,readFileSync(name));files++}}catch(error){if(error.code!=='ENOENT')throw error}
}
if(process.argv.includes('--history')){
  const seen=new Set();
  for(const line of git('rev-list','--objects','--all').toString().split('\n').filter(Boolean)){
    const split=line.indexOf(' '),oid=split<0?line:line.slice(0,split),name=split<0?'':line.slice(split+1);
    if(name&&privatePath(name))failures.push(`history/${name}: private runtime or credential file`);
    if(seen.has(oid)||git('cat-file','-t',oid).toString().trim()!=='blob')continue;
    seen.add(oid);inspect(`history/${name||oid.slice(0,12)}`,git('cat-file','blob',oid));blobs++;
  }
}
if(failures.length){
  console.error('Public source check failed. Credential values are hidden.');
  for(const line of new Set(failures))console.error(line);
  process.exitCode=1;
}else console.log(`Public source check passed: ${files} files, ${blobs} history blobs; no blocked paths or credential patterns.`);
