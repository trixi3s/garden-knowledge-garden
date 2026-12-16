'use client';
import {useEffect,useRef,useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {Minus,Plus,RotateCcw,Flower2,MousePointer2} from 'lucide-react';
import {categories,type Resource} from '@/lib/shared';
import {findingColors,type Finding} from '@/lib/ai-contract';
import {createCategoryAssets,createCategoryPlant} from '@/lib/category-flower';
import {categoryFlowers,gardenGrowth,type GardenGrowth} from '@/lib/garden-growth';
import styles from './space-garden.module.css';
const growthHistory=new Map<string,number>();
const locations=[[-2.5,1,.1],[0,1.2,-.7],[2.5,.8,.1],[-2.4,-1.5,-.2],[0,-1.4,.3],[2.5,-1.6,-.5]];
export default function Space({resources,onOpen,onCategory,selectedIds=[],onToggleSource,selectionMode=false,findings=[],focusIds=[],provenance=[]}:{resources:Resource[];onOpen:(id:string)=>void;onCategory:(c:string)=>void;selectedIds?:string[];onToggleSource?:(id:string)=>void;selectionMode?:boolean;findings?:Finding[];focusIds?:string[];provenance?:{target:string;sources:string[]}[]}){
 const container=useRef<HTMLDivElement>(null),labels=useRef<(HTMLButtonElement|null)[]>([]),flowerLabels=useRef(new Map<string,HTMLButtonElement>()),action=useRef<(kind:string)=>void>(()=>{});
 const callbacks=useRef({onOpen,onCategory,onToggleSource,selectionMode}),selection=useRef(selectedIds),focus=useRef(focusIds),cameraSaved=useRef<THREE.Vector3|null>(null);
 callbacks.current={onOpen,onCategory,onToggleSource,selectionMode};selection.current=selectedIds;focus.current=focusIds;
 const [error,setError]=useState(false),[hover,setHover]=useState(''),[compact,setCompact]=useState(()=>typeof window!=='undefined'&&window.innerWidth<540);
 const layoutMode=useRef(compact);
 const growthMemory=useRef(growthHistory),hoveredId=useRef('');
 const findingsKey=JSON.stringify(findings),provenanceKey=JSON.stringify(provenance);
 useEffect(()=>{
  const el=container.current;if(!el)return;if(layoutMode.current!==compact){cameraSaved.current=null;layoutMode.current=compact}let renderer:THREE.WebGLRenderer;
  try{renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'})}catch{setError(true);return}
  setError(false);renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setClearColor(0x050a09,0);el.insertBefore(renderer.domElement,el.firstChild);
  renderer.domElement.setAttribute('aria-label','각 자료를 꽃으로 표현한 3D 지식 정원. 꽃이나 꽃 이름을 눌러 자료를 선택하고, 드래그로 회전할 수 있어요.');
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(42,1,.1,70),initialDistance=Math.min(18,Math.max(10.5,10.8/(el.clientWidth/(el.clientHeight||1))));camera.position.copy(cameraSaved.current||new THREE.Vector3(0,0,initialDistance));
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.06;controls.minDistance=4.5;controls.maxDistance=20;controls.enablePan=false;controls.autoRotate=!matchMedia('(prefers-reduced-motion: reduce)').matches;controls.autoRotateSpeed=.12;
  scene.add(new THREE.HemisphereLight('#effff7','#14221c',2.6));const key=new THREE.DirectionalLight('#d3e7ff',3.4);key.position.set(-3,4,6);scene.add(key);const rim=new THREE.PointLight('#b89cdd',18,18);rim.position.set(3,1,-2);scene.add(rim);
  const assetSets=categoryFlowers.map(createCategoryAssets),flowers:{id:string;category:string;flower:ReturnType<typeof createCategoryPlant>;root:THREE.Vector3;from:GardenGrowth;to:GardenGrowth;size:number;labelOffset:number}[]=[],geometries:THREE.BufferGeometry[]=[],materials:THREE.Material[]=[],nodes=new Map<string,THREE.Vector3>(),categoryAnchors=new Map<number,THREE.Vector3>();
  
  const parsed=JSON.parse(findingsKey) as Finding[];
  const line=(points:THREE.Vector3[],color:string,opacity=.4)=>{const g=new THREE.BufferGeometry().setFromPoints(points),m=new THREE.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false});geometries.push(g);materials.push(m);const result=new THREE.Line(g,m);scene.add(result);return result};
  for(let i=0;i<categories.length;i++){
   const c=categories[i],spec=categoryFlowers[i],items=resources.filter(r=>r.category===c.name),to=gardenGrowth(items.length),from=gardenGrowth(growthMemory.current.get(c.name)??0);
   growthMemory.current.set(c.name,items.length);
   const position=compact?[i%2===0?-1.7:1.7,1.6-Math.floor(i/2)*2.3,i%2===0?0:-.15]:locations[i];
   const origin=new THREE.Vector3(...position as[number,number,number]);
   categoryAnchors.set(i,origin.clone().add(new THREE.Vector3(0,to.stemHeight*to.scale+.85,0)));
   const specimens:({id:string;title:string}|null)[]=items.length?items.slice(0,80):[null];
   specimens.forEach((r,j)=>{
    const a=j/Math.max(items.length,3)*Math.PI*2+.4,rad=j===0?0:Math.min(.9,.50+Math.floor(j/8)*.07),root=origin.clone().add(new THREE.Vector3(Math.cos(a)*rad,Math.sin(a)*rad*.55,Math.sin(a*1.8+i)*.25));
    const flower=createCategoryPlant(assetSets[i],spec,j*.7+i),size=j===0?1:.5,point=root.clone().add(new THREE.Vector3(0,to.stemHeight*to.scale*size,0));
    flower.group.position.copy(point);flower.group.scale.setScalar(to.scale*size);flower.group.userData=r?{id:r.id,title:r.title}:{category:c.name,title:`${c.name} · 새싹`};flower.group.rotation.z=Math.sin(j*3.1+i)*.06;flower.setGrowth(to);scene.add(flower.group);
    if(r)nodes.set(r.id,point);flowers.push({id:r?.id||'',category:c.name,flower,root,from,to,size,labelOffset:j%2*48});
    for(const type of ['contradiction','gap','relation']as const)if(r&&parsed.some(f=>f.type===type&&f.sourceIds.includes(r.id))){
     const radius=to.scale*(.55+to.bloomSize*.5+['contradiction','gap','relation'].indexOf(type)*.12),points=Array.from({length:49},(_,k)=>{const a=k/48*Math.PI*1.55;return point.clone().add(new THREE.Vector3(Math.cos(a)*radius,Math.sin(a)*radius,.1))});line(points,findingColors[type],.85);
    }
   });
  }
  for(const f of parsed){const points=f.sourceIds.map(id=>nodes.get(id)).filter((p):p is THREE.Vector3=>!!p);for(let i=1;i<points.length;i++)line([points[0],points[0].clone().lerp(points[i],.45).add(new THREE.Vector3(0,.2,0)),points[i]],findingColors[f.type],.8)}
  for(const link of JSON.parse(provenanceKey)as {target:string;sources:string[]}[]){const target=nodes.get(link.target);if(target)for(const id of link.sources){const source=nodes.get(id);if(source)line([source,source.clone().lerp(target,.5).add(new THREE.Vector3(0,.35,0)),target],'#b9a2ec',.55)}}
  const grid=new THREE.GridHelper(16,28,'#275445','#142b24');grid.position.y=-2.6;const gridMats=Array.isArray(grid.material)?grid.material:[grid.material];for(const m of gridMats){m.transparent=true;m.opacity=.2;materials.push(m)}geometries.push(grid.geometry);scene.add(grid);
  const starGeometry=new THREE.BufferGeometry(),positions=[];for(let i=0;i<70;i++)positions.push(Math.sin(i*82.1)*9,Math.cos(i*37.4)*6,-2-Math.abs(Math.cos(i*12))*4);starGeometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometries.push(starGeometry);const starMaterial=new THREE.PointsMaterial({color:'#a6cfbf',size:.018,transparent:true,opacity:.45});materials.push(starMaterial);scene.add(new THREE.Points(starGeometry,starMaterial));
  let lastFitDistance=initialDistance;const resize=()=>{const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;if((w<540)!==compact)setCompact(w<540);const fit=Math.min(18,Math.max(10.5,10.8/(w/h)));camera.position.multiplyScalar(fit/lastFitDistance);lastFitDistance=fit;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix()};const observer=new ResizeObserver(resize);observer.observe(el);resize();
  const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();let down={x:0,y:0};
  const hit=(e:PointerEvent)=>{const rect=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);raycaster.setFromCamera(pointer,camera);let target:THREE.Object3D|undefined=raycaster.intersectObjects(flowers.map(f=>f.flower.group),true)[0]?.object;while(target&&!target.userData.id&&!target.userData.category)target=target.parent||undefined;return target};
  const onDown=(e:PointerEvent)=>{down={x:e.clientX,y:e.clientY};controls.autoRotate=false},onUp=(e:PointerEvent)=>{if(Math.hypot(e.clientX-down.x,e.clientY-down.y)>=5)return;const node=hit(e);if(node){if(node.userData.category){callbacks.current.onCategory(node.userData.category);return}if(callbacks.current.selectionMode)callbacks.current.onToggleSource?.(node.userData.id);else callbacks.current.onOpen(node.userData.id)}},onMove=(e:PointerEvent)=>{const node=hit(e);hoveredId.current=node?.userData.id||'';renderer.domElement.style.cursor=node?'pointer':'grab';setHover(node?.userData.title||'')},onLeave=()=>{hoveredId.current='';setHover('')};
  for(const [name,fn]of [['pointerdown',onDown],['pointerup',onUp],['pointermove',onMove],['pointerleave',onLeave]]as const)renderer.domElement.addEventListener(name,fn);
  action.current=kind=>{if(kind==='reset'){camera.position.set(0,0,initialDistance);controls.target.set(0,0,0);controls.autoRotate=false}else{const pos=camera.position.clone().multiplyScalar(kind==='in'?.82:1.22);if(pos.length()>=4.5&&pos.length()<=20)camera.position.copy(pos)}controls.update()};
  let frame=0;const projected=new THREE.Vector3(),growthStart=performance.now(),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const render=()=>{frame=requestAnimationFrame(render);controls.update();const w=el.clientWidth,h=el.clientHeight;
   const progress=reduced?1:Math.min(1,(performance.now()-growthStart)/1100),ease=1-Math.pow(1-progress,3);
   for(const {id,flower,root,from,to,size,labelOffset}of flowers){
    const current:GardenGrowth={...to};for(const key of ['stemHeight','bloomSize','openness','leafSize','scale']as const)current[key]=from[key]+(to[key]-from[key])*ease;
    flower.setGrowth(current);
    const selected=!!id&&selection.current.includes(id),focused=!!id&&focus.current.includes(id),dimmed=focus.current.length>0&&!focused,scale=current.scale*size*(selected||focused?1.08:1);
    flower.group.scale.setScalar(scale);flower.group.position.copy(root).add(new THREE.Vector3(0,current.stemHeight*scale,0));flower.halo.visible=selected||focused;
    flower.petalMaterial.opacity=dimmed ? .18 : selected ? .94 : .82;flower.veinMaterial.opacity=dimmed ? .14 : .56;flower.stemMaterial.opacity=dimmed ? .25 : 1;
    const label=id?flowerLabels.current.get(id):undefined;if(label){projected.copy(flower.group.position).project(camera);label.style.left=`${Math.max(72,Math.min(w-72,(projected.x*.5+.5)*w))}px`;label.style.top=`${(-projected.y*.5+.5)*h+64+labelOffset}px`;const visible=to.count<=3||selected||focused||hoveredId.current===id||document.activeElement===label;label.style.opacity=visible?(dimmed?'.3':'1'):'0';label.style.pointerEvents=visible?'auto':'none';label.style.visibility=projected.z>1?'hidden':'visible'}
   }
   for(const [i,point]of categoryAnchors){const label=labels.current[i];if(!label)continue;projected.copy(point).project(camera);label.style.left=`${(projected.x*.5+.5)*w}px`;label.style.top=`${(-projected.y*.5+.5)*h}px`;label.style.opacity=projected.z>1?'0':'1'}renderer.render(scene,camera)};render();
  return()=>{cameraSaved.current=camera.position.clone();cancelAnimationFrame(frame);observer.disconnect();controls.dispose();for(const [name,fn]of [['pointerdown',onDown],['pointerup',onUp],['pointermove',onMove],['pointerleave',onLeave]]as const)renderer.domElement.removeEventListener(name,fn);for(const {flower}of flowers)flower.dispose();assetSets.forEach(a=>a.dispose());geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());renderer.dispose();renderer.domElement.remove()};
 },[resources,findingsKey,provenanceKey,compact]);
 return <div className={`space-canvas-wrap botanical-garden ${styles.garden}`}><div className="space-canvas" ref={container}>{!error&&categories.map((c,i)=>{const n=resources.filter(r=>r.category===c.name).length,spec=categoryFlowers[i],growth=gardenGrowth(n);return <button className={`cluster-label ${styles.categoryLabel}`} style={{'--cluster-color':spec.color}as React.CSSProperties} ref={el=>{labels.current[i]=el}} key={c.name} onClick={()=>onCategory(c.name)} aria-label={`${c.name}, ${spec.name}, 자료 ${n}개, ${growth.stage}`} title={`${spec.name} · 자료를 담을수록 자라요`}><span><i style={{background:spec.color}}/>{c.name}</span><small>{spec.name} · {n}개 · {growth.stage}</small></button>})}{!error&&resources.filter(r=>categories.some(c=>c.name===r.category)).slice(0,30).map(r=><button key={r.id} ref={el=>{if(el)flowerLabels.current.set(r.id,el);else flowerLabels.current.delete(r.id)}} className={`flower-node-label ${selectedIds.includes(r.id)?'is-selected':''} ${resources.filter(item=>item.category===r.category).length>3?styles.crowdedLabel:''}`} onClick={()=>selectionMode?onToggleSource?.(r.id):onOpen(r.id)} aria-label={`${r.title} ${selectionMode?'꽃 선택':'자료 열기'}`} aria-pressed={selectionMode?selectedIds.includes(r.id):undefined}>{r.title}<span>{selectedIds.includes(r.id)?'SELECTED':'OPEN SPECIMEN'}</span></button>)}{error&&<div className="webgl-error"><Flower2 size={32}/><h3>이 브라우저에서는 3D를 표시할 수 없어요.</h3><p>WebGL을 지원하는 브라우저를 사용하거나<br/>자료 목록에서 선택해 주세요.</p></div>}</div><div className={styles.growthLegend}>0 새싹 · 1 줄기 · 2–3 봉오리 · 4–7 개화 · 8+ 만개</div><div className="space-bottom"><span><MousePointer2 size={14}/><span>{hover||(selectionMode?'꽃을 눌러 선택 · 드래그로 회전':'꽃을 눌러 자료 열기 · 스크롤로 확대')}</span></span><div className="space-controls"><button onClick={()=>action.current('reset')} aria-label="3D 보기 초기화"><RotateCcw size={15}/><span>초기화</span></button><i/><button onClick={()=>action.current('out')} aria-label="3D 축소"><Minus size={17}/></button><button onClick={()=>action.current('in')} aria-label="3D 확대"><Plus size={17}/></button></div></div></div>;
}
