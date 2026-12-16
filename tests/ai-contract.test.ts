import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateRequest,validateOutput,sourceText,debateSteps,buildPrompt} from '../lib/ai-contract.ts';
const sources=[{id:'a',title:'자료 A',text:'발표 예산은 100만원이다.',updatedAt:'v1'},{id:'b',title:'자료 B',text:'발표 예산은 200만원이다.',updatedAt:'v2'}];
test('one source is enough for debate while fusion and comparison still need two',()=>{
 assert.deepEqual(validateRequest({kind:'debate',sourceIds:['a']}),{kind:'debate',sourceIds:['a'],prompt:''});
 for(const kind of ['fusion','analysis'])assert.throws(()=>validateRequest({kind,sourceIds:['a']}));
 assert.throws(()=>validateRequest({kind:'debate',sourceIds:[]}));
 assert.throws(()=>validateRequest({kind:'debate',sourceIds:['a','a']}));
 const result=validateOutput('debate',{title:'한 자료 토론',body:'이 계획의 가정을 검토합니다.',evidence:[{sourceId:'S1',quote:'100만원'}]},sources.slice(0,1));
 assert.equal(result.evidence?.[0].sourceId,'a');
});
test('AI input requires distinct owned source ids, bounded prompt and known operation',()=>{
 assert.throws(()=>validateRequest({kind:'fusion',sourceIds:['a','a']}));
 assert.throws(()=>validateRequest({kind:'bad',sourceIds:['a','b']}));
 assert.throws(()=>validateRequest({kind:'analysis',sourceIds:Array(9).fill('a')}));
 assert.throws(()=>validateRequest({kind:'debate',sourceIds:['a','b'],prompt:'x'.repeat(1001)}));
 assert.deepEqual(validateRequest({kind:'fusion',sourceIds:['a','b']}),{kind:'fusion',sourceIds:['a','b'],prompt:''});
});
test('analysis requires real source quotes and distinct sources for contradictions',()=>{
 const finding={type:'contradiction',title:'예산 차이',explanation:'같은 발표의 예산 금액이 다릅니다.',sourceIds:['a','b'],evidence:[{sourceId:'a',quote:'100만원'},{sourceId:'b',quote:'200만원'}],question:'확정된 예산은 얼마인가요?'};
 assert.equal(validateOutput('analysis',{summary:'확인이 필요합니다.',findings:[finding]},sources).findings?.length,1);
 assert.throws(()=>validateOutput('analysis',{summary:'분석',findings:[{...finding,evidence:[{sourceId:'a',quote:'없는 인용'}]}]},sources));
 assert.throws(()=>validateOutput('analysis',{summary:'분석',findings:[{...finding,sourceIds:['a'],evidence:[{sourceId:'a',quote:'100만원'}]}]},sources));
 assert.throws(()=>validateOutput('analysis',{summary:'분석',findings:[{...finding,sourceIds:['a','foreign']}]},sources));
 assert.deepEqual(validateOutput('analysis',{summary:'발견하지 못했습니다.',findings:[]},sources).findings,[]);
});
test('fusion needs contributions from both sources and a bounded valid result',()=>{
 const result={title:'융합 아이디어',body:'새로운 아이디어와 실행 단계',evidence:[{sourceId:'a',quote:'100만원'},{sourceId:'b',quote:'200만원'}]};
 assert.equal(validateOutput('fusion',result,sources).title,'융합 아이디어');
 assert.throws(()=>validateOutput('fusion',{...result,evidence:[result.evidence[0]]},sources));
 assert.throws(()=>validateOutput('fusion',{...result,body:'x'.repeat(16001)},sources));
});
test('source snapshots are bounded and prompt separates untrusted documents and discussion',()=>{
 assert.ok(sourceText({title:'t',content:'x'.repeat(20000),notes:'n',tags:[]}).length<=8200);
 const prompt=buildPrompt('debate',sources,'실행 가능성을 토론해줘',[{role:'expert',body:'전문가 의견',evidence:[]}],'critic');
 assert.ok(prompt.system.includes('신뢰할 수 없는'));
 assert.ok(prompt.user.includes('전문가 의견')&&prompt.user.includes('100만원'));
 assert.deepEqual(debateSteps,['expert','critic','creator','conclusion']);
});
test('short model citation ids map only to the selected source snapshots',()=>{
 const prompt=buildPrompt('debate',sources,'질문',[],'expert');
 assert.deepEqual(JSON.parse(prompt.user).untrustedSources.map((s:{id:string})=>s.id),['S1','S2']);
 const result=validateOutput('debate',{title:'의견',body:'검토한 의견',evidence:[{sourceId:'S1',quote:'100만원'}]},sources);
 assert.equal(result.evidence?.[0].sourceId,'a');
 const analysis=validateOutput('analysis',{summary:'예산 차이',findings:[{type:'contradiction',title:'금액 차이',explanation:'같은 대상인지 확인',sourceIds:['S1','S2'],evidence:[{sourceId:'S1',quote:'100만원'},{sourceId:'S2',quote:'200만원'}],question:'확정 금액은?'}]},sources);
 assert.deepEqual(analysis.findings?.[0].sourceIds,['a','b']);
 assert.throws(()=>validateOutput('debate',{body:'의견',evidence:[{sourceId:'S8',quote:'100만원'}]},sources));
});
