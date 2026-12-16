import { env } from 'cloudflare:workers';
import { getDb } from '@/db';
import { resources } from '@/db/schema';
import { and, eq } from 'drizzle-orm';
import { owner, ownResource, toResource, failure, AppError, checkOrigin, tagsFrom } from '@/lib/server';
import { categories, summarize } from '@/lib/shared';
export async function GET(req:Request, ctx:{params:Promise<{id:string}>}) {
  try{const u=await owner(),{id}=await ctx.params;return Response.json({resource:toResource(await ownResource(id,u.userId),true)},{headers:{'Cache-Control':'no-store'}})}catch(e){return failure(e)}
}
export async function PATCH(req:Request, ctx:{params:Promise<{id:string}>}) {
  try {
    checkOrigin(req);const u=await owner(),{id}=await ctx.params,row=await ownResource(id,u.userId);
    const body=await req.json() as Record<string,unknown>;
    const update:Partial<typeof resources.$inferInsert>={updatedAt:new Date().toISOString()};
    if(typeof body.title==='string'){if(!body.title.trim())throw new AppError('제목을 입력해 주세요.');update.title=body.title.trim().slice(0,180)}
    if(typeof body.notes==='string'){update.notes=body.notes.slice(0,20000);update.summary=summarize(update.notes||row.content)}
    if(typeof body.content==='string'&&row.type==='note'){update.content=body.content.slice(0,120000);if(!update.content.trim())throw new AppError('메모 내용을 입력해 주세요.');update.summary=summarize(update.notes||row.notes||update.content)}
    if(typeof body.category==='string'){if(!categories.some(c=>c.name===body.category))throw new AppError('올바른 분류를 선택해 주세요.');update.category=body.category}
    if(typeof body.tags==='string')update.tags=JSON.stringify(tagsFrom(body.tags));
    if(typeof body.pinned==='boolean')update.pinned=body.pinned?1:0;
    await getDb().update(resources).set(update).where(and(eq(resources.id,id),eq(resources.ownerId,u.userId)));
    return Response.json({resource:toResource({...row,...update} as typeof row,true)});
  }catch(e){return failure(e)}
}
export async function DELETE(req:Request, ctx:{params:Promise<{id:string}>}) {
  try{checkOrigin(req);const u=await owner(),{id}=await ctx.params,row=await ownResource(id,u.userId);await getDb().delete(resources).where(and(eq(resources.id,id),eq(resources.ownerId,u.userId)));if(row.fileKey&&env.BUCKET)await env.BUCKET.delete(row.fileKey);return Response.json({ok:true})}catch(e){return failure(e)}
}
