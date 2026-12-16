import { env } from 'cloudflare:workers';
import { owner, ownResource, failure, AppError } from '@/lib/server';
export async function GET(req:Request,ctx:{params:Promise<{id:string}>}) {
  try {
    const u=await owner(),{id}=await ctx.params,row=await ownResource(id,u.userId);
    if(!row.fileKey||!env.BUCKET)throw new AppError('원본 파일을 찾을 수 없어요.',404);
    const object=await env.BUCKET.get(row.fileKey);if(!object)throw new AppError('원본 파일을 찾을 수 없어요.',404);
    const inline=row.type==='image'&&!new URL(req.url).searchParams.has('download');
    return new Response(object.body,{headers:{'Content-Type':row.mimeType||'application/octet-stream','Content-Disposition':`${inline?'inline':'attachment'}; filename*=UTF-8''${encodeURIComponent(row.fileName||'file')}`,'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",'Cache-Control':'private, no-store'}});
  }catch(e){return failure(e)}
}
