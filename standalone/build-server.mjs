import {build} from 'esbuild';
import path from 'node:path';
await build({entryPoints:['standalone/server.mjs'],outfile:'dist-local/server.mjs',bundle:true,platform:'node',format:'esm',target:'node22',plugins:[{name:'local-bindings',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:path.resolve('standalone/bindings.mjs')}));
 b.onResolve({filter:/chatgpt-auth$/},()=>({path:path.resolve('standalone/auth.mjs')}));
 b.onResolve({filter:/^@\/lib\/link-transport$/},()=>({path:path.resolve('standalone/link-transport.mjs')}));
}}]});
