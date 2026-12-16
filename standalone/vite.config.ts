import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
const project=process.cwd();
export default defineConfig({root:path.join(project,'standalone'),publicDir:path.join(project,'public'),plugins:[react()],resolve:{alias:{'next/dynamic':path.join(project,'standalone/dynamic.tsx'),'@':project}},build:{outDir:path.join(project,'dist-local/client'),emptyOutDir:true}});
