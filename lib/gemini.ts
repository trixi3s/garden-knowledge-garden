import {env} from 'cloudflare:workers';
import {AppError} from './server';
import {responseSchema,type AIKind} from './ai-contract';
const supportedModels=['gemini-3.1-flash-lite','gemini-2.5-flash-lite'];
export function geminiConfig(){
 const model=env.GEMINI_MODEL||'gemini-3.1-flash-lite';
 return {configured:!!env.GEMINI_API_KEY,model,supported:supportedModels.includes(model)};
}
export function requireGemini(){
 const config=geminiConfig();
 if(!config.configured)throw new AppError('서버에 GEMINI_API_KEY를 설정하면 AI 기능을 사용할 수 있어요.',503);
 if(!config.supported)throw new AppError('무료 등급 지원 모델을 설정해 주세요: gemini-3.1-flash-lite',503);
 return config.model;
}
export async function generateJSON(model:string,kind:AIKind,prompt:{system:string;user:string}):Promise<unknown>{
 if(!supportedModels.includes(model))throw new AppError('지원하지 않는 AI 모델이에요.',400);
 let response:Response;
 try{response=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{
  method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':env.GEMINI_API_KEY!},
  body:JSON.stringify({systemInstruction:{parts:[{text:prompt.system}]},contents:[{role:'user',parts:[{text:prompt.user}]}],generationConfig:{temperature:kind==='fusion'?.75:.3,maxOutputTokens:8192,responseMimeType:'application/json',responseJsonSchema:responseSchema(kind,(JSON.parse(prompt.user).untrustedSources as {id:string}[]).map(s=>s.id))}}),
  signal:AbortSignal.timeout(60000),
 });}catch{throw new AppError('Gemini 응답을 받지 못했어요. 연결 상태를 확인하고 다시 시도해 주세요.',504)}
 if(!response.ok){
  // Never forward provider bodies: they may contain private request details.
  if(response.status===429)throw new AppError('Gemini 무료 사용 한도 또는 요청 속도 한도에 도달했어요. 잠시 뒤 다시 시도해 주세요.',429);
  if(response.status===400||response.status===401||response.status===403)throw new AppError('Gemini 키의 권한·유효성 및 모델 사용 가능 여부를 확인해 주세요.',502);
  if(response.status===404)throw new AppError('설정한 Gemini 모델을 사용할 수 없어요. 서버의 GEMINI_MODEL을 확인해 주세요.',502);
  throw new AppError('Gemini 서버가 요청을 처리하지 못했어요. 잠시 뒤 다시 시도해 주세요.',502);
 }
 let data:{candidates?:{finishReason?:string;content?:{parts?:{text?:string;thought?:boolean}[]}}[]};
 try{const text=await response.text();if(text.length>1024*1024)throw new Error();data=JSON.parse(text)}catch{throw new AppError('Gemini 응답을 읽지 못했어요. 다시 시도해 주세요.',502)}
 const candidate=data.candidates?.[0];
 if(candidate?.finishReason!=='STOP')throw new AppError('Gemini가 완성된 답변을 반환하지 않았어요. 주제나 자료를 바꿔 다시 시도해 주세요.',502);
 const text=candidate.content?.parts?.filter(p=>!p.thought).map(p=>p.text||'').join('');
 try{return JSON.parse(text||'')}catch{throw new AppError('Gemini 응답이 올바른 JSON 형식이 아니에요. 다시 시도해 주세요.',502)}
}
