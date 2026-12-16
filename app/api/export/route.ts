import {brand} from '@/lib/brand';
import { getDb } from '@/db';
import { resources } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { owner,toResource,failure } from '@/lib/server';
export async function GET() {
  try{const u=await owner(),rows=await getDb().select().from(resources).where(eq(resources.ownerId,u.userId));return Response.json({app:brand.name,exportedAt:new Date().toISOString(),resources:rows.map(r=>toResource(r,true))},{headers:{'Content-Disposition':`attachment; filename="garden-library-${new Date().toISOString().slice(0,10)}.json"`,'Cache-Control':'no-store'}})}catch(e){return failure(e)}
}
