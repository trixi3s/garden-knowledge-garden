'use client';
import {useCallback,useEffect,useState,type ReactNode} from 'react';
import GardenOnboarding,{onboardingStorageKey} from './garden-onboarding';

export default function GardenFrame({children}:{children:ReactNode}){
  const [welcome,setWelcome]=useState(false);
  useEffect(()=>{
    try{setWelcome(localStorage.getItem(onboardingStorageKey)!=='done')}catch{setWelcome(true)}
    const show=()=>setWelcome(true);
    window.addEventListener('garden:show-onboarding',show);
    return()=>window.removeEventListener('garden:show-onboarding',show);
  },[]);
  const finish=useCallback(()=>{
    try{localStorage.setItem(onboardingStorageKey,'done')}catch{/* The garden remains usable when browser storage is disabled. */}
    setWelcome(false);
  },[]);
  return <div className="garden-atmosphere">
    <div inert={welcome} aria-hidden={welcome||undefined}>{children}</div>
    {welcome&&<GardenOnboarding onFinish={finish}/>}
  </div>;
}
