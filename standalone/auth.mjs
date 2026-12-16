import {AsyncLocalStorage} from 'node:async_hooks';
const auth=new AsyncLocalStorage();
export function withLocalOwner(fn){return auth.run({userId:'local-owner',displayName:'나의 로컬 공간',email:'local@localhost',fullName:null},fn)}
export async function getChatGPTUser(){return auth.getStore()||null}
