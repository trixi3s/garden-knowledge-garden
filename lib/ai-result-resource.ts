import {roleNames,findingNames,type AIKind,type AIOutput,type AISource,type DebateTurn,type Evidence} from './ai-contract';
import {summarize} from './shared';

const resultTags:Record<AIKind,string>={fusion:'AI 융합',debate:'AI 토론',analysis:'AI 분석'};
function evidenceText(evidence:Evidence[],sources:AISource[]){
 return evidence.map(e=>`[${sources.find(s=>s.id===e.sourceId)?.title||'원문 자료'}] (${e.sourceId})\n“${e.quote}”`).join('\n\n');
}
export function aiResultResource(input:{id:string;ownerId:string;kind:AIKind;result:AIOutput;sources:AISource[];turns:DebateTurn[];prompt:string;createdAt:string;updatedAt:string}){
 const {kind,result,sources,turns}=input;
 let title=result.title||'',body='';
 if(kind==='fusion')body=`${result.body}\n\n── 융합의 근거 ──\n${evidenceText(result.evidence||[],sources)}`;
 if(kind==='debate'){
  title=title||`AI 토론: ${sources[0]?.title||'선택한 자료'}`;
  body=turns.length?turns.map(turn=>`## ${roleNames[turn.role]||turn.role}\n\n${turn.body}\n\n── 원문 근거 ──\n${evidenceText(turn.evidence,sources)}`).join('\n\n'):result.body||'';
 }
 if(kind==='analysis'){
  title=`충돌·공백 분석: ${sources[0]?.title||'선택한 자료'}`;
  body=`${result.summary||''}\n\n${result.findings?.length?result.findings.map(f=>`## ${findingNames[f.type]} 후보: ${f.title}\n\n${f.explanation}${f.question?`\n\n다음으로 확인할 질문: ${f.question}`:''}\n\n── 원문 근거 ──\n${evidenceText(f.evidence,sources)}`).join('\n\n'):'선택한 자료에서 근거가 충분한 항목을 찾지 못했어요.'}`;
 }
 const content=`${body}\n\nAI가 제안한 ${kind==='fusion'?'아이디어':'분석'}입니다. 원문과 함께 검토하세요.`;
 return {id:input.id,ownerId:input.ownerId,title:title.slice(0,180),type:'note',category:'학습 · 리서치',aiKind:kind,tags:JSON.stringify([resultTags[kind]]),content,summary:summarize(kind==='debate'?result.body||body:kind==='analysis'?result.summary||body:result.body||body),notes:input.prompt,createdAt:input.createdAt,updatedAt:input.updatedAt};
}
