import { env } from 'cloudflare:workers';
import { getDb } from '@/db';
import { resources } from '@/db/schema';
import { and, eq, desc, like, or, sql } from 'drizzle-orm';
import { owner, toResource, failure, AppError, checkOrigin, tagsFrom } from '@/lib/server';
import { categories, aiResultCategories, classify, summarize, type Kind } from '@/lib/shared';
import { extractLink, publicURL } from '@/lib/link';
import { detectFileKind, inputLink } from '@/lib/capture';
export async function GET(req:Request) {
  try {
    const user=await owner(), db=getDb(), url=new URL(req.url), q=(url.searchParams.get('q')||'').trim().slice(0,200);
    const conditions=[eq(resources.ownerId,user.userId)];
    if(q){const escaped=q.replace(/[!%_]/g,'!$&');const p=`%${escaped}%`;conditions.push(or(sql`${resources.title} LIKE ${p} ESCAPE '!'`,sql`${resources.content} LIKE ${p} ESCAPE '!'`,sql`${resources.notes} LIKE ${p} ESCAPE '!'`,sql`${resources.tags} LIKE ${p} ESCAPE '!'`)!) }
    const category=url.searchParams.get('category'), type=url.searchParams.get('type');
    const aiKind=url.searchParams.get('aiKind');
    if(aiKind){const resultCategory=aiResultCategories.find(c=>c.kind===aiKind);if(!resultCategory)throw new AppError('올바른 AI 결과 카테고리를 선택해 주세요.');conditions.push(eq(resources.aiKind,resultCategory.kind));}
    if(category)conditions.push(eq(resources.category,category));if(type)conditions.push(eq(resources.type,type));
    if(url.searchParams.get('pinned')==='1')conditions.push(eq(resources.pinned,1));
    const rows=await db.select().from(resources).where(and(...conditions)).orderBy(desc(resources.pinned),desc(resources.createdAt)).limit(1000);
    const stats=await db.select({category:resources.category,type:resources.type,count:sql<number>`count(*)`}).from(resources).where(eq(resources.ownerId,user.userId)).groupBy(resources.category,resources.type);
    return Response.json({resources:rows.map(r=>toResource(r)),stats,user:{id:user.userId,name:user.displayName}}, {headers:{'Cache-Control':'no-store'}});
  } catch(e){return failure(e)}
}
export async function POST(req:Request) {
  let uploadedKey:string|null=null,requestId:string|null=null,importOwner:string|null=null;
  try {
    checkOrigin(req);const user=await owner(), db=getDb(), form=await req.formData();
    const get=(key:string,n=120000)=>String(form.get(key)||'').slice(0,n).trim();
    requestId=get('requestId',100)||null;importOwner=user.userId;
    if(requestId&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestId))throw new AppError('잘못된 저장 요청이에요. 새로 담아 주세요.');
    if(requestId){const saved=await db.select().from(resources).where(and(eq(resources.id,requestId),eq(resources.ownerId,user.userId))).get();if(saved)return Response.json({resource:toResource(saved,true)},{status:200});}
    const file=form.get('file'),text=get('text',20000),requestedType=get('type');
    const type=(requestedType&&requestedType!=='auto'?requestedType:file instanceof File?detectFileKind(file.name):inputLink(text)?'link':'note') as Kind;
    if(!['link','note','document','sheet','image'].includes(type))throw new AppError('지원하지 않는 파일 형식이에요. PDF, DOCX, TXT, MD, XLSX, CSV, TSV 또는 사진을 올려 주세요.');
    let title=get('title',180),content=get('content')||(type==='note'?text:''),status=get('extractionStatus',40)||'ready';
    const notes=[get('notes',20000),file instanceof File?text:''].filter(Boolean).join('\n').slice(0,20000),tags=tagsFrom(get('tags',500));let url:string|null=null;
    if(type==='link') {
      url=publicURL(get('url',2000)||inputLink(text)||'').toString();
      try{const extracted=await extractLink(url);if(!title)title=extracted.title;content=extracted.content;status=content?'ready':'metadata';}
      catch{status='metadata';}
      if(!title)title=new URL(url).hostname;
    }
    let fileName:string|null=null,mimeType:string|null=null,bytes=0;
    const id=requestId||crypto.randomUUID();
    if(['document','sheet','image'].includes(type)) {
      if(!(file instanceof File)||!file.size)throw new AppError('저장할 파일을 선택해 주세요.');
      if(file.size>15*1024*1024)throw new AppError('파일은 15MB 이하로 올려 주세요.',413);
      const ext=file.name.split('.').pop()?.toLowerCase()||'';
      const allowed={document:['pdf','docx','txt','md'],sheet:['xlsx','csv','tsv'],image:['jpg','jpeg','png','webp','gif','avif']};
      if(!allowed[type as keyof typeof allowed].includes(ext))throw new AppError('지원하지 않는 파일 형식이에요. 파일 선택 안내를 확인해 주세요.');
      if(!env.BUCKET)throw new AppError('파일 저장소에 연결하지 못했어요.',503);
      fileName=file.name.slice(0,240);const mime:Record<string,string>={pdf:'application/pdf',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',txt:'text/plain',md:'text/plain',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',csv:'text/csv',tsv:'text/tab-separated-values',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif',avif:'image/avif'};mimeType=mime[ext]||'application/octet-stream';bytes=file.size;
      uploadedKey=`${user.userId}/${id}/${crypto.randomUUID()}`;
      await env.BUCKET.put(uploadedKey,await file.arrayBuffer(),{httpMetadata:{contentType:mimeType}});
      if(!title)title=fileName.replace(/\.[^.]+$/,'');
      if(!content)status='metadata';
    }
    if(type==='note'&&!content&&!notes)throw new AppError('기억하고 싶은 내용을 적어 주세요.');
    if(!title)title=(content||notes).split('\n')[0].slice(0,80)||'제목 없는 자료';
    const selected=get('category',100),category=categories.some(c=>c.name===selected)?selected:classify(`${title} ${notes} ${tags.join(' ')} ${content.slice(0,3000)}`);
    const now=new Date().toISOString();
    const row={id,ownerId:user.userId,title,type,category,aiKind:null,tags:JSON.stringify(tags),content,notes,summary:summarize(notes||content),url,fileKey:uploadedKey,fileName,mimeType,bytes,pinned:0,extractionStatus:status,createdAt:now,updatedAt:now};
    await db.insert(resources).values(row);
    return Response.json({resource:toResource(row,true)},{status:201});
  }catch(e){
    if(uploadedKey&&env.BUCKET)await env.BUCKET.delete(uploadedKey).catch(()=>{});
    if(requestId&&importOwner){try{const saved=await getDb().select().from(resources).where(and(eq(resources.id,requestId),eq(resources.ownerId,importOwner))).get();if(saved)return Response.json({resource:toResource(saved,true)},{status:200});}catch{}}
    return failure(e);
  }
}
