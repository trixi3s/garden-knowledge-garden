export const categories = [
  { name: '디자인 · 영감', color: '#bf6247', keywords: /디자인|브랜드|인테리어|컬러|design|brand|ux|ui|figma|영감/i },
  { name: '프로젝트 · 업무', color: '#4d7779', keywords: /프로젝트|업무|회의|개발|기획|project|api|코드|서비스|백엔드/i },
  { name: '학습 · 리서치', color: '#77886a', keywords: /학습|공부|논문|연구|수업|리서치|발표|인공지능|research|study/i },
  { name: '일상 · 기록', color: '#b19658', keywords: /일상|기록|일기|요리|레시피|책|독서|메모/i },
  { name: '여행 · 장소', color: '#a67969', keywords: /여행|장소|맛집|카페|호텔|제주|부산|서울|travel|cafe/i },
  { name: '분류 대기', color: '#969994', keywords: /$^/ },
];
export type AIResultKind='fusion'|'debate'|'analysis';
export const aiResultCategories=[
  {kind:'fusion' as const,name:'정보 융합',color:'#8be8cb'},
  {kind:'debate' as const,name:'AI 토론',color:'#b6a0c9'},
  {kind:'analysis' as const,name:'충돌·공백 분석',color:'#a2bfcd'},
];
export function resourceCategory(resource:{category:string;aiKind?:AIResultKind|null}){
 return aiResultCategories.find(c=>c.kind===resource.aiKind)||categories.find(c=>c.name===resource.category)||categories[5];
}
export type Kind = 'link' | 'note' | 'document' | 'sheet' | 'image';
export const kindLabels: Record<Kind, string> = { link: '링크', note: '메모', document: '문서', sheet: '시트', image: '사진' };
export type Resource = {
  aiKind?:AIResultKind|null;
  id: string; title: string; type: Kind; category: string; tags: string[]; content?: string; notes: string; summary: string;
  url: string | null; fileName: string | null; mimeType: string | null; bytes: number;
  hasFile: boolean; pinned: boolean; extractionStatus: string; createdAt: string; updatedAt: string;
};
export function classify(text: string) { return categories.find(c => c.keywords.test(text))?.name || '분류 대기'; }
export function summarize(text: string) { return text.replace(/\s+/g, ' ').trim().slice(0, 180); }
export function relativeDate(iso: string) {
  const days=Math.floor((Date.now()-Date.parse(iso))/86400000);
  if(days<1) return '오늘'; if(days===1) return '어제'; if(days<7) return `${days}일 전`;
  return new Date(iso).toLocaleDateString('ko-KR',{month:'short',day:'numeric'});
}
export function fileSize(n:number) { return n<1024 ? `${n} B` : n<1048576 ? `${(n/1024).toFixed(0)} KB` : `${(n/1048576).toFixed(1)} MB`; }
