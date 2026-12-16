import {and,desc,eq,lt} from 'drizzle-orm';
import {getDb} from '@/db';
import {aiRuns,resources} from '@/db/schema';
import {owner,ownResource,toResource,AppError,checkOrigin,failure} from '@/lib/server';
import {geminiConfig,requireGemini,generateJSON} from '@/lib/gemini';
import {validateRequest,sourceText,buildPrompt,validateOutput,debateSteps,roleNames,type AIRun,type AISource,type DebateTurn,type AIOutput} from '@/lib/ai-contract';
import {aiResultResource} from '@/lib/ai-result-resource';
type Row=typeof aiRuns.$inferSelect;
function publicRun(row:Row,current?:{id:string;updatedAt:string}[]):AIRun{
 const {ownerId:_,sources,turns,result,...rest}=row;
 const parsed=JSON.parse(sources) as AISource[];
 return {...rest,kind:row.kind as AIRun['kind'],status:row.status as AIRun['status'],sources:parsed,sourceIds:parsed.map(s=>s.id),turns:JSON.parse(turns),result:result?JSON.parse(result):null,...(current?{stale:parsed.some(s=>current.find(r=>r.id===s.id)?.updatedAt!==s.updatedAt),missingSources:parsed.some(s=>!current.some(r=>r.id===s.id))}:{})};
}
async function expireInterrupted(userId:string){
 // Each run has at most four 60s calls. Old running rows are safe to retry after a restart.
 await getDb().update(aiRuns).set({status:'failed',error:'이전 작업이 중단되었어요. 완료된 발언부터 이어서 시도할 수 있어요.',updatedAt:new Date().toISOString()}).where(and(eq(aiRuns.ownerId,userId),eq(aiRuns.status,'running'),lt(aiRuns.updatedAt,new Date(Date.now()-10*60000).toISOString())));
}
export async function GET(){try{
 const user=await owner();await expireInterrupted(user.userId);
 const rows=await getDb().select().from(aiRuns).where(eq(aiRuns.ownerId,user.userId)).orderBy(desc(aiRuns.createdAt)).limit(40);
 const current=await getDb().select({id:resources.id,updatedAt:resources.updatedAt}).from(resources).where(eq(resources.ownerId,user.userId));
 const config=geminiConfig();return Response.json({configured:config.configured&&config.supported,model:config.model,runs:rows.map(r=>publicRun(r,current))},{headers:{'Cache-Control':'no-store'}});
 }catch(e){return failure(e)}}
export async function POST(req:Request){
 let run:Row|undefined;
 try{
  checkOrigin(req);const user=await owner();
  const text=await req.text();if(text.length>20000)throw new AppError('요청이 너무 커요.',413);
  let raw:Record<string,unknown>;try{raw=JSON.parse(text)}catch{throw new AppError('잘못된 요청이에요.')}
  let input;try{input=validateRequest(raw)}catch(e){throw new AppError((e as Error).message)}
  const id=raw.requestId;if(typeof id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))throw new AppError('올바른 작업 식별자가 필요해요.');
  const db=getDb();await expireInterrupted(user.userId);
  const existing=await db.select().from(aiRuns).where(eq(aiRuns.id,id)).get();
  if(existing){
   if(existing.ownerId!==user.userId)throw new AppError('작업을 찾을 수 없어요.',404);
   const old=publicRun(existing);
   if(existing.kind!==input.kind||existing.prompt!==input.prompt||JSON.stringify(old.sourceIds)!==JSON.stringify(input.sourceIds))throw new AppError('같은 작업의 입력은 바꿀 수 없어요. 새 작업으로 시작해 주세요.',409);
   if(existing.status==='completed'||existing.status==='running'||raw.retry!==true)return Response.json({run:old},{status:existing.status==='running'?202:200});
  }
  // Verify source access even on retries, before sending anything to the provider.
  const owned=await Promise.all(input.sourceIds.map(sourceId=>ownResource(sourceId,user.userId)));
  const model=requireGemini(),now=new Date().toISOString();
  if(existing){
   const snapshots=JSON.parse(existing.sources) as AISource[];
   if(snapshots.some(s=>owned.find(r=>r.id===s.id)?.updatedAt!==s.updatedAt))throw new AppError('자료가 수정되었어요. 최신 자료로 새 작업을 시작해 주세요.',409);
   try{const claimed=await db.update(aiRuns).set({status:'running',error:'',updatedAt:now}).where(and(eq(aiRuns.id,id),eq(aiRuns.status,'failed'))).returning().get();if(!claimed){const current=await db.select().from(aiRuns).where(eq(aiRuns.id,id)).get();return Response.json({run:publicRun(current!)},{status:202})}}catch{throw new AppError('진행 중인 AI 작업이 있어요. 완료된 뒤 다시 시도해 주세요.',409)}
   run={...existing,status:'running',error:'',updatedAt:now};
  }else{
   const snapshots:AISource[]=owned.map(row=>{const r=toResource(row,true);return{id:r.id,title:r.title,text:sourceText({...r,notes:r.notes||''}),updatedAt:r.updatedAt,metadataOnly:r.extractionStatus==='metadata'}});
   run={id,ownerId:user.userId,kind:input.kind,status:'running',sources:JSON.stringify(snapshots),prompt:input.prompt,model,step:'자료 검토',turns:'[]',result:null,error:'',generatedResourceId:null,createdAt:now,updatedAt:now};
   try{await db.insert(aiRuns).values(run).run()}catch{run=undefined;throw new AppError('진행 중인 AI 작업이 있어요. 완료된 뒤 다시 시도해 주세요.',409)}
  }
  const snapshots=JSON.parse(run.sources) as AISource[],turns=JSON.parse(run.turns) as DebateTurn[];
  let result:AIOutput|null=null;
  const steps=input.kind==='debate'?debateSteps:[input.kind];
  for(let index=input.kind==='debate'?turns.length:0;index<steps.length;index++){
   const step=steps[index];
   await db.update(aiRuns).set({step:roleNames[step]||'자료 분석',updatedAt:new Date().toISOString()}).where(eq(aiRuns.id,id)).run();
   const output=await generateJSON(run.model,input.kind,buildPrompt(input.kind,snapshots,run.prompt,turns,step));
   try{result=validateOutput(input.kind,output,snapshots)}catch(e){throw new AppError((e as Error).message,502)}
   if(input.kind==='debate'){
    turns.push({role:step,body:result.body!,evidence:result.evidence!});
    await db.update(aiRuns).set({turns:JSON.stringify(turns),updatedAt:new Date().toISOString()}).where(eq(aiRuns.id,id)).run();
   }
  }
  if(!result&&input.kind==='debate'&&turns.length===4)result={title:'토론 결론',body:turns[3].body,evidence:turns[3].evidence};
  const generatedResourceId=`ai-${id}`;
  const complete={status:'completed',step:'완료',result:JSON.stringify(result),error:'',generatedResourceId,updatedAt:new Date().toISOString()};
  await db.batch([
    db.insert(resources).values(aiResultResource({id:generatedResourceId,ownerId:user.userId,kind:input.kind,result:result!,sources:snapshots,turns,prompt:run.prompt,createdAt:run.createdAt,updatedAt:complete.updatedAt})),
    db.update(aiRuns).set(complete).where(eq(aiRuns.id,id)),
  ]);
  const saved=await db.select().from(aiRuns).where(eq(aiRuns.id,id)).get();
  return Response.json({run:publicRun(saved!)},{status:existing?200:201});
 }catch(e){
  if(run?.status==='running'){
   const message=e instanceof AppError?e.message:'AI 작업을 완료하지 못했어요. 다시 시도해 주세요.';
   await getDb().update(aiRuns).set({status:'failed',error:message,updatedAt:new Date().toISOString()}).where(eq(aiRuns.id,run.id)).run();
   const saved=await getDb().select().from(aiRuns).where(eq(aiRuns.id,run.id)).get();
   return Response.json({error:message,run:publicRun(saved!)},{status:e instanceof AppError?e.status:500});
  }
  return failure(e);
 }
}
