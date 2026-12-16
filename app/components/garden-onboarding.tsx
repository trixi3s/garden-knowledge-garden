'use client';
import {useEffect,useRef,useState,type KeyboardEvent} from 'react';
import {ArrowLeft,ArrowRight,FileText,Link2,Search,Sprout} from 'lucide-react';

export const onboardingStorageKey='garden:onboarding:v1';
const steps=[
  {label:'발견을 담아요',title:<>작은 발견 하나가,<br/><em>정원의 시작이 돼요.</em></>,description:<>흩어져 있던 링크, 문서, 메모를 한곳에.<br/>가볍게 담는 순간부터 정원이 시작돼요.</>,caption:'A SMALL SEED. A NEW BEGINNING.',tags:['링크','문서 · 시트','사진 · 메모']},
  {label:'기록을 연결해요',title:<>필요한 순간에,<br/><em>다시 꺼내보세요.</em></>,description:<>제목부터 자료 속 내용까지, 기억나는 단어로.<br/>주제별로 모인 기록이 새로운 연결을 만들어요.</>,caption:'EVERY THOUGHT FINDS ITS PLACE.',tags:['본문 검색','주제별 분류','나만의 보관함']},
  {label:'생각을 피워요',title:<>모일수록 피어나는,<br/><em>나만의 지식 정원.</em></>,description:<>자료가 쌓이면 카테고리의 꽃도 자라나요.<br/>3D 화단에서 둘러보고, AI로 아이디어를 이어보세요.</>,caption:'LET YOUR KNOWLEDGE BLOOM.',tags:['자라나는 꽃','3D 화단','아이디어 융합']},
];

function WelcomePlant({step}:{step:number}){
  return <div className={`welcome-illustration welcome-stage-${step}`} aria-hidden="true">
    <div className="welcome-orbit orbit-one"/><div className="welcome-orbit orbit-two"/>
    <span className="welcome-coordinate">G / 001<br/>A LIVING ARCHIVE</span>
    <svg className="welcome-plant" viewBox="0 0 440 420" fill="none">
      <defs>
        <linearGradient id="welcome-leaf" x1="140" y1="300" x2="265" y2="160" gradientUnits="userSpaceOnUse"><stop stopColor="#7E9FAA" stopOpacity=".08"/><stop offset="1" stopColor="#8BE8CB" stopOpacity=".6"/></linearGradient>
        <radialGradient id="welcome-petal"><stop stopColor="#8BE8CB" stopOpacity=".12"/><stop offset=".8" stopColor="#9C7A97" stopOpacity=".5"/><stop offset="1" stopColor="#C4B9D2" stopOpacity=".75"/></radialGradient>
      </defs>
      <ellipse cx="220" cy="354" rx="135" ry="27" stroke="#8BE8CB" strokeOpacity=".18"/>
      <ellipse cx="220" cy="354" rx="80" ry="15" stroke="#8BE8CB" strokeOpacity=".14" strokeDasharray="3 7"/>
      <g className="welcome-seed"><path d="M220 349c-21-6-29-23-16-34 13-10 31-2 32 13 1 9-6 17-16 21Z" fill="#8BE8CB" fillOpacity=".45" stroke="#B4F2DD"/><path d="m207 321 13 28" stroke="#D2F8E9" strokeOpacity=".6"/></g>
      <g className="welcome-growing-plant">
        <path className="welcome-stem" d="M220 352c-10-65 17-111 0-195" stroke="#8BE8CB" strokeWidth="3" strokeLinecap="round"/>
        <path d="M221 295c-44 0-66-22-75-52 42-1 68 16 75 52Z" fill="url(#welcome-leaf)" stroke="#8BE8CB" strokeOpacity=".7"/>
        <path d="m153 251 67 44" stroke="#C7F4E2" strokeOpacity=".5"/>
        <g className="welcome-upper-leaf"><path d="M221 247c41-2 62-24 71-55-41 1-65 19-71 55Z" fill="url(#welcome-leaf)" stroke="#8BE8CB" strokeOpacity=".7"/><path d="m285 200-64 47" stroke="#C7F4E2" strokeOpacity=".5"/></g>
        <g className="welcome-bloom" style={{transformOrigin:'220px 153px'}}>
          {[0,60,120,180,240,300].map(angle=><g key={angle} transform={`rotate(${angle} 220 153)`}><path d="M220 153c-35-15-47-53-21-71 25-18 48 13 21 71Z" fill="url(#welcome-petal)" stroke="#B8DDD3" strokeOpacity=".7"/><path d="M220 153c-10-26-11-47-12-63" stroke="#DDD0E3" strokeOpacity=".35"/></g>)}
          <circle cx="220" cy="153" r="13" fill="#8BE8CB" fillOpacity=".8"/>
          <circle cx="220" cy="153" r="6" fill="#E5F9DE"/>
        </g>
      </g>
      <circle cx="111" cy="159" r="3" fill="#8BE8CB" fillOpacity=".7"/><circle cx="327" cy="255" r="2" fill="#B5A0BB"/>
      <path d="M315 98h10m-5-5v10M120 298h8m-4-4v8" stroke="#B0C2CE" strokeOpacity=".6"/>
    </svg>
    <span className="welcome-floating-card card-link"><Link2 size={15}/><span>영감이 된 링크</span><i/></span>
    <span className="welcome-floating-card card-note"><FileText size={15}/><span>오늘의 작은 기록</span><i/></span>
    <span className="welcome-search-dot"><Search size={17}/></span>
    <span className="welcome-figure-caption" key={step}>{steps[step].caption}</span>
  </div>;
}

export default function GardenOnboarding({onFinish}:{onFinish:()=>void}){
  const [step,setStep]=useState(0),[leaving,setLeaving]=useState(false);
  const dialog=useRef<HTMLDivElement>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  useEffect(()=>{
    const previous=document.activeElement as HTMLElement|null;
    const overflow=document.body.style.overflow;
    document.body.style.overflow='hidden';dialog.current?.focus();
    return()=>{
      if(timer.current)clearTimeout(timer.current);
      document.body.style.overflow=overflow;
      if(previous?.isConnected&&previous!==document.body&&previous.getClientRects().length)previous.focus();
      else document.querySelector<HTMLButtonElement>('.logo-button')?.focus();
    };
  },[]);
  function finish(){
    if(leaving)return;
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){onFinish();return}
    setLeaving(true);timer.current=setTimeout(onFinish,320);
  }
  function handleKey(event:KeyboardEvent<HTMLDivElement>){
    event.stopPropagation();
    if(event.key==='Escape'){event.preventDefault();finish()}
    if(event.key!=='Tab')return;
    const buttons=dialog.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
    if(!buttons?.length)return;
    const first=buttons[0],last=buttons[buttons.length-1];
    if(event.shiftKey&&(document.activeElement===first||document.activeElement===dialog.current)){event.preventDefault();last.focus()}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}
  }
  return <div className={`garden-welcome${leaving?' is-leaving':''}`} role="dialog" aria-modal="true" aria-label="Garden 시작 안내" aria-describedby="welcome-description" tabIndex={-1} ref={dialog} onKeyDown={handleKey}>
    <header className="welcome-header"><span className="welcome-logo"><Sprout size={22}/>Garden<span>KNOWLEDGE GARDEN</span></span><button className="welcome-skip" onClick={finish} disabled={leaving}>건너뛰기 <ArrowRight size={14}/></button></header>
    <div className="welcome-layout">
      <WelcomePlant step={step}/>
      <div className="welcome-copy">
        <p className="welcome-eyebrow"><i/> A PLACE FOR YOUR THOUGHTS</p>
        <div className="welcome-copy-content" key={step} aria-live="polite" aria-atomic="true">
          <span className="welcome-step-label">0{step+1} / {steps[step].label}</span>
          <h1>{steps[step].title}</h1><p id="welcome-description">{steps[step].description}</p>
          <div className="welcome-tags">{steps[step].tags.map(tag=><span key={tag}>{tag}</span>)}</div>
        </div>
        <div className="welcome-actions">
          {step>0&&<button className="welcome-back" aria-label="이전 단계" onClick={()=>setStep(step-1)} disabled={leaving}><ArrowLeft size={17}/></button>}
          <button className="welcome-next" onClick={()=>step===2?finish():setStep(step+1)} disabled={leaving}>{step===2?'Garden 시작하기':'다음으로'}<ArrowRight size={17}/></button>
          <span className="welcome-page">0{step+1}<span> / 03</span></span>
        </div>
      </div>
    </div>
    <footer className="welcome-footer"><nav aria-label="시작 안내 단계">{steps.map((item,index)=><button key={item.label} className={step===index?'active':''} onClick={()=>setStep(index)} disabled={leaving} aria-label={`${index+1}단계 ${item.label}`} aria-current={step===index?'step':undefined}><span>0{index+1}</span>{item.label}</button>)}</nav><span>COLLECT A LITTLE. GROW SOMETHING.</span></footer>
  </div>;
}
