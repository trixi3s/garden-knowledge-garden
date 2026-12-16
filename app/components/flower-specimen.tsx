'use client';
import {useEffect,useRef} from 'react';
import * as THREE from 'three';
import {createFlowerAssets,createFlower} from '@/lib/flower';
export default function FlowerSpecimen(){
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const el=ref.current;if(!el)return;let renderer:THREE.WebGLRenderer;
  try{renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'})}catch{return}
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.setClearColor(0x000000,0);el.appendChild(renderer.domElement);
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(35,1,.1,40);camera.position.set(.1,.05,5.2);
  scene.add(new THREE.HemisphereLight('#edfff9','#182925',2.8));const key=new THREE.DirectionalLight('#c7e7ff',3.4);key.position.set(-2,3,5);scene.add(key);const rim=new THREE.PointLight('#c78bff',12,12);rim.position.set(2,.5,-1);scene.add(rim);
  const assets=createFlowerAssets(),flower=createFlower(assets,'#e0f3ed',.8);flower.group.position.set(0,.43,0);flower.group.scale.setScalar(1.25);flower.group.rotation.z=-.16;scene.add(flower.group);
  const resize=()=>{const w=el.clientWidth,h=el.clientHeight;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix()};const observer=new ResizeObserver(resize);observer.observe(el);resize();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;let frame=0;
  const render=(time:number)=>{frame=requestAnimationFrame(render);if(!reduced)flower.group.rotation.y=Math.sin(time*.00015)*.2-.2;renderer.render(scene,camera)};render(0);
  return()=>{cancelAnimationFrame(frame);observer.disconnect();flower.dispose();assets.dispose();renderer.dispose();renderer.domElement.remove()};
 },[]);
 return <div className="botanical-specimen" aria-hidden="true"><div className="specimen-crosshair crosshair-a"/><div className="specimen-crosshair crosshair-b"/><div className="specimen-canvas" ref={ref}/><span className="specimen-note specimen-note-a">ORGANIC FORM<br/>CONNECTED THOUGHTS</span><span className="specimen-note specimen-note-b">IDEAS IN BLOOM<br/><b>GROW SOMETHING NEW.</b></span><span className="specimen-caption">A LIVING ARCHIVE OF YOUR MIND</span></div>;
}
