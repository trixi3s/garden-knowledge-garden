import { AppError } from './server';
import { linkFetch } from '@/lib/link-transport';
export function publicURL(value:string) {
  let u:URL; try { u=new URL(value); } catch { throw new AppError('올바른 웹 주소를 입력해 주세요.'); }
  const host=u.hostname.toLowerCase().replace(/\.$/,'');
  if(!['https:','http:'].includes(u.protocol)||u.username||u.password||(u.port&&!['443','80'].includes(u.port))
    ||!host.includes('.')||host.includes(':')||/^[\d.]+$/.test(host)||/(^|\.)(localhost|local|internal|test|invalid|arpa)$/.test(host)) {
    throw new AppError('공개된 웹사이트의 http 또는 https 주소를 입력해 주세요.');
  }
  return u;
}
function decode(s:string) { return s.replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&#(\d+);/g,(_,n)=>String.fromCharCode(+n)); }
export async function extractLink(value:string) {
  let u=publicURL(value);
  for(let redirects=0;redirects<4;redirects++) {
    const res=await linkFetch(u.toString(),{redirect:'manual',headers:{'User-Agent':'Moa-Knowledge-Library/1.0',Accept:'text/html,text/plain'},signal:AbortSignal.timeout(10000)});
    if([301,302,303,307,308].includes(res.status)) { const location=res.headers.get('location');if(!location)throw new Error('redirect');u=publicURL(new URL(location,u).toString());continue; }
    if(!res.ok||!/text\/html|text\/plain/.test(res.headers.get('content-type')||''))throw new Error('unavailable');
    if(Number(res.headers.get('content-length'))>2000000)throw new Error('too large');
    const reader=res.body?.getReader();if(!reader)throw new Error('empty');
    let size=0,raw='';const decoder=new TextDecoder();
    while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>1000000){await reader.cancel();break;}raw+=decoder.decode(value,{stream:true});}
    const title=decode(raw.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]||u.hostname).replace(/\s+/g,' ').trim().slice(0,180);
    const content=decode(raw.replace(/<(script|style|nav|footer|header)[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]+>/g,' ')).replace(/\s+/g,' ').trim().slice(0,120000);
    return {title,content};
  }
  throw new Error('too many redirects');
}
