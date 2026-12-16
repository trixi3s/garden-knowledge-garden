import { getDb } from '@/db';
import { resources } from '@/db/schema';
import { owner,failure,checkOrigin } from '@/lib/server';
import { summarize } from '@/lib/shared';
import { and,eq,like } from 'drizzle-orm';
const samples=[
  {title:'좋은 디자인은 작은 관찰에서 시작된다',type:'note',category:'디자인 · 영감',tags:['디자인','영감'],content:'좋은 디자인을 위한 관찰 노트\n\n사용자가 어떤 순간에 멈추는지, 무엇을 먼저 누르는지 관찰하자. 좋은 인터페이스는 기능을 늘리는 것보다 다음 행동을 명확하게 보여주는 데서 시작된다.\n\n다음 프로젝트에 적용할 원칙\n• 화면마다 하나의 핵심 행동에 집중하기\n• 중요한 정보는 충분한 여백으로 강조하기\n• 색상과 움직임은 의미가 있을 때만 사용하기'},
  {title:'웹서비스 발표 준비 체크리스트',type:'note',category:'프로젝트 · 업무',tags:['발표','웹서비스'],content:'발표 준비 체크리스트\n\n1. 서비스가 해결하는 문제 소개\n2. 자료 등록 시연: 메모, 링크, 문서, 시트, 사진\n3. 새로고침 후에도 자료가 남는지 확인\n4. 제목, 태그, 문서 본문으로 검색\n5. 3D 공간에서 분류별 탐색\n6. 백엔드와 데이터베이스 구조 설명\n\n발표는 문제 → 해결 → 실제 시연 → 개선 방향 순서로 진행한다.'},
  {title:'SQLite — 작고 단단한 데이터베이스',type:'link',category:'학습 · 리서치',tags:['데이터베이스','SQLite'],url:'https://www.sqlite.org/about.html',content:'SQLite 학습을 위한 참고 링크입니다. SQLite는 파일 기반의 관계형 데이터베이스 엔진입니다. 자료의 제목, 분류, 태그, 본문을 테이블에 저장하고 SQL로 조회할 수 있습니다. 이 설명은 예시 자료이며 원문을 자동 수집한 내용이 아닙니다.'},
  {title:'제주에서 천천히 걷고 싶은 곳',type:'note',category:'여행 · 장소',tags:['제주','여행'],content:'제주 여행 위시리스트\n\n• 사려니숲길: 아침에 조용히 걷기\n• 금능해변: 해 질 무렵 바다 보기\n• 구좌의 작은 책방: 마음에 드는 책 한 권 고르기\n\n일정을 너무 촘촘하게 잡지 말고 하루에 두 곳 정도만 방문하기.'},
  {title:'이번 주에 기억하고 싶은 문장',type:'note',category:'일상 · 기록',tags:['독서','기록'],content:'기록은 더 많이 기억하려는 노력이 아니라, 필요할 때 다시 만날 수 있도록 자리를 만들어두는 일이다.\n\n흩어진 생각과 발견을 한곳에 모으기. 완벽하게 정리하려고 미루기보다, 일단 담아두고 나중에 연결하기.'},
  {title:'프로젝트 회의 — 다음 할 일',type:'note',category:'프로젝트 · 업무',tags:['회의','할일'],content:'프로젝트 회의 메모\n\n결정 사항\n• 자료 보관과 검색을 핵심 기능으로 설정\n• 업로드 파일과 메타데이터를 분리하여 저장\n• 3D 공간은 분류별로 자료를 묶어서 표시\n\n다음 할 일\n• 모바일 화면 확인\n• 실제 파일을 업로드하여 테스트\n• 발표 시연 순서 정리'},
  {title:'타이포그래피 관찰 노트',type:'note',category:'디자인 · 영감',tags:['타이포그래피','UX'],content:'화면에서 글의 위계를 만드는 방법\n\n제목은 굵기와 크기로, 본문은 줄 간격으로, 보조 정보는 색상으로 구분한다.\n\n한국어 본문은 지나치게 작은 크기를 피하고, 문장이 읽기 편하도록 줄 길이를 조절한다. 버튼의 문구는 사용자가 얻게 되는 결과를 분명하게 설명한다.'},
  {title:'언젠가 읽어볼 자료',type:'note',category:'분류 대기',tags:['나중에'],content:'아직 정리하지 못한 아이디어를 이곳에 남겨두세요. 자료를 열어 분류와 태그를 수정하면 나만의 지식 공간에 자연스럽게 연결됩니다.'},
];
export async function POST(req:Request) {
  try {
    checkOrigin(req);const u=await owner(),db=getDb();
    const existing=await db.select({id:resources.id}).from(resources).where(and(eq(resources.ownerId,u.userId),like(resources.id,'example-%'))).limit(1);
    if(existing.length)return Response.json({added:0,message:'예시 자료가 이미 담겨 있어요.'});
    const now=Date.now();
    await db.insert(resources).values(samples.map((s,i)=>({id:`example-${crypto.randomUUID()}`,ownerId:u.userId,title:s.title,type:s.type,category:s.category,tags:JSON.stringify(s.tags),content:s.content,notes:'발표 흐름을 살펴볼 수 있는 예시 자료입니다. 자유롭게 수정하거나 삭제하세요.',summary:summarize(s.content),url:'url'in s?s.url:null,fileKey:null,fileName:null,mimeType:null,bytes:0,pinned:i===1?1:0,extractionStatus:'ready',createdAt:new Date(now-i*3600000*8).toISOString(),updatedAt:new Date(now).toISOString()})));
    return Response.json({added:samples.length});
  }catch(e){return failure(e)}
}
