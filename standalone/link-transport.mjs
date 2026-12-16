import dns from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import {Readable} from 'node:stream';
import {isIP} from 'node:net';
export function isPublicIPv4(value){
 if(isIP(value)!==4)return false;const [a,b,c]=value.split('.').map(Number);
 if(a===0||a===10||a===127||a>=224||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&b===168||a===100&&b>=64&&b<=127||a===198&&(b===18||b===19))return false;
 if(a===192&&(b===0||b===2)||a===198&&b===51&&c===100||a===203&&b===0&&c===113)return false;
 return true;
}
export async function resolvePublicAddress(hostname,lookup=dns.lookup){
 const addresses=await lookup(hostname,{family:4,all:true});if(!addresses.length||addresses.some(a=>!isPublicIPv4(a.address)))throw new Error('Private network link targets are blocked');return addresses[0].address;
}
export async function linkFetch(url,init={}){
 const parsed=new URL(url);if(!['https:','http:'].includes(parsed.protocol)||parsed.username||parsed.password)throw new Error('Unsupported URL');
 const address=await resolvePublicAddress(parsed.hostname);
 return new Promise((resolve,reject)=>{
  const request=(parsed.protocol==='https:'?https:http).request(parsed,{method:'GET',agent:false,headers:init.headers,signal:init.signal,lookup:(_host,opts,cb)=>opts.all?cb(null,[{address,family:4}]):cb(null,address,4)},response=>{
   const headers=new Headers();for(const [key,value] of Object.entries(response.headers))if(value!==undefined)headers.set(key,Array.isArray(value)?value.join(', '):value);
   resolve(new Response(Readable.toWeb(response),{status:response.statusCode||502,headers}));
  });request.on('error',reject);request.end();
 });
}
