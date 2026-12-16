import {sql} from 'drizzle-orm';
import { sqliteTable, text, integer, index, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const resources = sqliteTable('resources', {
  id: text('id').primaryKey(), ownerId: text('owner_id').notNull(),
  title: text('title').notNull(), type: text('type').notNull(),
  category: text('category').notNull(), tags: text('tags').notNull().default('[]'),
  aiKind:text('ai_kind',{enum:['fusion','debate','analysis']}),
  content: text('content').notNull().default(''), notes: text('notes').notNull().default(''),
  summary: text('summary').notNull().default(''), url: text('url'),
  fileKey: text('file_key'), fileName: text('file_name'), mimeType: text('mime_type'),
  bytes: integer('bytes').notNull().default(0), pinned: integer('pinned').notNull().default(0),
  extractionStatus: text('extraction_status').notNull().default('ready'),
  createdAt: text('created_at').notNull(), updatedAt: text('updated_at').notNull(),
}, table => [index('resources_owner_idx').on(table.ownerId),index('resources_owner_ai_kind_idx').on(table.ownerId,table.aiKind)]);

export const aiRuns = sqliteTable('ai_runs', {
  id:text('id').primaryKey(),ownerId:text('owner_id').notNull(),kind:text('kind').notNull(),
  status:text('status').notNull(),sources:text('sources').notNull(),prompt:text('prompt').notNull().default(''),
  model:text('model').notNull(),step:text('step').notNull().default(''),
  turns:text('turns').notNull().default('[]'),result:text('result'),error:text('error').notNull().default(''),
  generatedResourceId:text('generated_resource_id'),createdAt:text('created_at').notNull(),updatedAt:text('updated_at').notNull(),
},table=>[index('ai_runs_owner_idx').on(table.ownerId,table.createdAt),uniqueIndex('ai_runs_one_active_idx').on(table.ownerId).where(sql`status = 'running'`)]);
