// Test-process preload only. The application never imports this module.
// No network request is made to Gemini by this test double.
const originalFetch=globalThis.fetch;let criticFailed=false;
globalThis.fetch=async(input,init)=>{
 if(String(input)!=='https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent')return originalFetch(input,init);
 const body=JSON.parse(init.body),system=body.systemInstruction.parts[0].text,context=JSON.parse(body.contents[0].parts[0].text),sources=context.untrustedSources;
 const evidence=sources.slice(0,2).map((s,i)=>({sourceId:s.id,quote:s.text.match(/발표 예산은 [0-9]+만원이다\./)[0]}));
 await new Promise(r=>setTimeout(r,450));
 if(system.includes('당신은 비판자입니다.')&&!criticFailed){criticFailed=true;return new Response('{}',{status:429})}
 const output=system.includes('모순 후보')?{summary:'[자동 테스트 응답] 예산 차이와 확정 절차를 확인하세요.',findings:[{type:'contradiction',title:'예산 금액이 다릅니다',explanation:'[자동 테스트 응답] 같은 발표의 계획인지 먼저 확인해야 합니다.',sourceIds:sources.slice(0,2).map(s=>s.id),evidence,question:'최종 확정된 예산은 얼마인가요?'},{type:'gap',title:'예산 확정 기준을 확인하세요',explanation:'[자동 테스트 응답] 인용문은 질문의 맥락이며, 선택 자료에서 확정 기준을 확인하지 못했습니다.',sourceIds:[sources[0].id],evidence:[evidence[0]],question:'누가 언제 예산을 승인하나요?'},{type:'relation',title:'발표 준비라는 공통 주제',explanation:'[자동 테스트 응답] 두 자료는 발표 준비의 예산을 다룹니다.',sourceIds:sources.slice(0,2).map(s=>s.id),evidence,question:''}]}:{title:'[자동 테스트] 예산 시나리오 비교 서비스',body:`[자동 테스트 응답]\n${context.untrustedPreviousTurns.length?'앞선 발언을 검토했습니다.':'두 자료의 예산을 시나리오로 연결합니다.'}\n<script>globalThis.aiPwned=true</script>\n실제 결과는 서버의 Gemini API 응답으로 생성됩니다.`,evidence};
 return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(output)}]}}]});
};
