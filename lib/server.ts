import { getChatGPTUser } from '@/app/chatgpt-auth';
import { getDb } from '@/db';
import { resources } from '@/db/schema';
import { and, eq } from 'drizzle-orm';
import type { Resource } from './shared';
export class AppError extends Error { constructor(message: string, public status=400) { super(message); } }
export async function owner() {
  const user=await getChatGPTUser();
  if(!user) throw new AppError('로그인 후 나만의 공간을 이용해 주세요.',401);
  return user;
}
export function toResource(row: typeof resources.$inferSelect, full=false): Resource {
  const {ownerId, fileKey, tags, pinned, content, ...rest}=row;
  let parsed:string[]=[]; try { parsed=JSON.parse(tags); } catch {}
  return {...rest, type: row.type as Resource['type'], ...(full?{content}:{}), tags:parsed, pinned:!!pinned, hasFile:!!fileKey};
}
export async function ownResource(id:string,userId:string) {
  const row=await getDb().select().from(resources).where(and(eq(resources.id,id),eq(resources.ownerId,userId))).get();
  if(!row) throw new AppError('자료를 찾을 수 없어요.',404);
  return row;
}
export function failure(error:unknown) {
  if(error instanceof AppError) return Response.json({error:error.message},{status:error.status});
  console.error('Request failed:',error instanceof Error ? error.name : 'unknown');
  return Response.json({error:'처리 중 문제가 생겼어요. 잠시 후 다시 시도해 주세요.'},{status:500});
}
export function checkOrigin(req:Request) {
  const origin=req.headers.get('origin');
  if(origin && origin!==new URL(req.url).origin) throw new AppError('허용되지 않은 요청이에요.',403);
  if(Number(req.headers.get('content-length'))>17*1024*1024) throw new AppError('파일은 15MB 이하로 올려 주세요.',413);
}
export function tagsFrom(value:string) { return [...new Set(value.split(/[,#\n]/).map(t=>t.trim()).filter(Boolean))].slice(0,12).map(t=>t.slice(0,30)); }
