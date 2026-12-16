import http from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {Readable} from 'node:stream';
import {withLocalOwner} from './auth.mjs';
import {env} from './bindings.mjs';
import * as library from '../app/api/resources/route.ts';
import * as item from '../app/api/resources/[id]/route.ts';
import * as original from '../app/api/resources/[id]/file/route.ts';
import * as demo from '../app/api/demo/route.ts';
import * as ai from '../app/api/ai/runs/route.ts';
import * as exportRoute from '../app/api/export/route.ts';
const port=Number(process.env.PORT||8787),hostname=process.env.MOA_BIND_ADDRESS||'127.0.0.1';
const client=path.resolve(process.env.MOA_CLIENT_DIR||'dist-local/client');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.json':'application/json','.wasm':'application/wasm'};
const csp="default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' blob: data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'";
function json(error,status){return Response.json({error},{status})}
const server=http.createServer(async(raw,out)=>{
 try{
  let origin;try{origin=new URL(`http://${raw.headers.host}`)}catch{throw Object.assign(new Error('Invalid host'),{status:403})}
  if(!['localhost','127.0.0.1','[::1]'].includes(origin.hostname)){out.writeHead(403);out.end('Local access only');return;}
  const url=new URL(raw.url||'/',origin),method=raw.method||'GET';
  if(!['GET','HEAD'].includes(method)&&raw.headers.origin&&raw.headers.origin!==origin.origin){out.writeHead(403);out.end('Invalid origin');return;}
  let body;const parts=[];let size=0;
  for await(const chunk of raw){size+=chunk.length;if(size>17*1024*1024)throw Object.assign(new Error('파일은 15MB 이하로 올려 주세요.'),{status:413});parts.push(chunk)}
  if(parts.length)body=Buffer.concat(parts);
  const req=new Request(url,{method,headers:raw.headers,...(body?{body}:{})});let response;
  if(url.pathname==='/api/health')response=Response.json({ok:!!(await env.DB.prepare('SELECT 1 as ok').first()),mode:'local'});
  else if(url.pathname.startsWith('/api/')){
   response=await withLocalOwner(async()=>{
    let mod,ctx={params:Promise.resolve({})};
    if(url.pathname==='/api/resources')mod=library;
    else if(url.pathname==='/api/demo')mod=demo;
    else if(url.pathname==='/api/ai/runs')mod=ai;
    else if(url.pathname==='/api/export')mod=exportRoute;
    else{const match=url.pathname.match(/^\/api\/resources\/([^/]+)(\/file)?$/);if(match){mod=match[2]?original:item;ctx={params:Promise.resolve({id:decodeURIComponent(match[1])})};}}
    if(!mod)return json('주소를 찾을 수 없어요.',404);if(typeof mod[method]!=='function')return json('지원하지 않는 요청이에요.',405);return mod[method](req,ctx);
   });
  }else if(method==='GET'||method==='HEAD'){
   let name;try{name=decodeURIComponent(url.pathname)}catch{throw Object.assign(new Error('잘못된 주소예요.'),{status:400})}
   const target=path.resolve(client,`.${name}`);
   if(target!==client&&!target.startsWith(client+path.sep)){response=json('허용되지 않은 주소예요.',403)}
   else{let actual=target;try{if(!(await stat(actual)).isFile())actual=path.join(client,'index.html')}catch{actual=path.join(client,'index.html')}
    response=new Response(method==='HEAD'?null:await readFile(actual),{headers:{'Content-Type':mime[path.extname(actual)]||'application/octet-stream','Cache-Control':'no-cache'}});
   }
  }else response=json('지원하지 않는 요청이에요.',405);
  const headers=Object.fromEntries(response.headers);headers['X-Content-Type-Options']='nosniff';headers['Referrer-Policy']='no-referrer';headers['Content-Security-Policy']=headers['Content-Security-Policy']||csp;
  out.writeHead(response.status,headers);if(response.body)Readable.fromWeb(response.body).pipe(out);else out.end();
 }catch(error){const status=error.status||500;out.writeHead(status,{'Content-Type':'application/json','X-Content-Type-Options':'nosniff'});out.end(JSON.stringify({error:status===500?'서버 처리 중 문제가 생겼어요.':error.message}));}
});
server.listen(port,hostname,()=>console.log(`Garden local server: http://127.0.0.1:${port}`));
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>server.close(()=>{env.close();process.exit(0)}));
