import path from 'node:path';
import {existsSync} from 'node:fs';
// Secrets are read by the Node server, never by Vite or the client bundle.
if(existsSync('.env.local'))process.loadEnvFile('.env.local');
import {createLocalBindings} from './storage.mjs';
export const env=await createLocalBindings({dataDir:process.env.MOA_DATA_DIR||path.resolve('data'),migrationsDir:process.env.MOA_MIGRATIONS_DIR||path.resolve('drizzle')});

env.GEMINI_API_KEY=process.env.GEMINI_API_KEY;
env.GEMINI_MODEL=process.env.GEMINI_MODEL;
await env.DB.prepare("UPDATE ai_runs SET status='failed', error='서버가 재시작되었어요. 완료된 발언부터 이어서 시도할 수 있어요.' WHERE status='running'").run();
