export type ImportStatus='queued'|'reading'|'saving'|'completed'|'failed';
export type ImportJob={
 id:string;ownerId:string;label:string;file?:File;text:string;title:string;tags:string;
 status:ImportStatus;attempts:number;error:string;warning:string;resourceId?:string;createdAt:string;
};
export type NewImport={id:string;ownerId:string;file?:File;text:string;title:string;tags:string};
const allowed:Record<ImportStatus,ImportStatus[]>={queued:['reading','failed'],reading:['saving','failed'],saving:['completed','failed'],failed:['queued'],completed:[]};
export function createImportJob(input:NewImport):ImportJob {
 return {...input,label:input.file?.name||input.title||input.text.trim().split('\n')[0].slice(0,70)||'제목 없는 자료',status:'queued',attempts:0,error:'',warning:'',createdAt:new Date().toISOString()};
}
export function transitionJob(job:ImportJob,patch:{status:ImportStatus;error?:string;warning?:string;resourceId?:string}):ImportJob {
 if(!allowed[job.status].includes(patch.status))throw new Error(`Invalid import transition: ${job.status} -> ${patch.status}`);
 if(patch.status==='completed'&&!patch.resourceId)throw new Error('A completed import requires a saved resource');
 return {...job,...patch,attempts:job.attempts+(patch.status==='reading'?1:0),error:patch.status==='failed'?patch.error||'처리에 실패했어요. 다시 시도해 주세요.':'',warning:patch.warning??job.warning,...(patch.status==='completed'?{file:undefined,text:'',title:'',tags:''}:{})};
}
export function retryableJobs(jobs:ImportJob[]){return jobs.filter(j=>j.status==='failed');}
export function queueCounts(jobs:ImportJob[]){return jobs.reduce((counts,j)=>{counts[j.status]++;return counts},{total:jobs.length,queued:0,reading:0,saving:0,completed:0,failed:0});}
export function restoreImportJob(job:ImportJob):ImportJob {
 if(job.status==='reading'||job.status==='saving')return {...job,status:'failed',error:'처리가 중단됐어요. 다시 시도하면 중복 없이 이어서 보관해요.'};
 return job;
}
