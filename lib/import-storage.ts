import {restoreImportJob,type ImportJob} from './import-queue';
const database='moa-pending-imports';
function open(){return new Promise<IDBDatabase>((resolve,reject)=>{const req=indexedDB.open(database,1);req.onupgradeneeded=()=>req.result.createObjectStore('jobs',{keyPath:'id'});req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
export async function readImportJobs(ownerId:string):Promise<ImportJob[]> {
 const db=await open();try{return await new Promise((resolve,reject)=>{const req=db.transaction('jobs','readonly').objectStore('jobs').getAll();req.onsuccess=()=>resolve((req.result as ImportJob[]).filter(j=>j.ownerId===ownerId).map(restoreImportJob).sort((a,b)=>a.createdAt.localeCompare(b.createdAt)));req.onerror=()=>reject(req.error);});}finally{db.close();}
}
export async function storeImportJob(job:ImportJob){const db=await open();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction('jobs','readwrite');tx.objectStore('jobs').put(job);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}finally{db.close();}}
export async function deleteImportJob(id:string){const db=await open();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction('jobs','readwrite');tx.objectStore('jobs').delete(id);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});}finally{db.close();}}
