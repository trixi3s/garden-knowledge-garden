import * as THREE from 'three';
import {type CategoryFlower,type GardenGrowth}from './garden-growth';

/** Space-only assets, so changing category plants never changes the home specimen. */
export function createCategoryAssets(spec:CategoryFlower){
 const petal=new THREE.BufferGeometry(),points:number[]=[],indices:number[]=[],veinPoints:number[]=[];
 const point=(t:number,u:number)=>{
  const tip=spec.kind==='iris'?Math.pow(Math.sin(Math.PI*t),1.12):spec.kind==='tulip'?Math.pow(Math.sin(Math.PI*t),.42):Math.pow(Math.sin(Math.PI*t),.7);
  const y=spec.cup*t*t+Math.sin(t*Math.PI)*.12+u*u*.07+(spec.kind==='iris'?Math.sin(t*Math.PI*2)*.09:0);
  return new THREE.Vector3(.035+t*spec.length,y,u*spec.width*tip);
 };
 for(let i=0;i<=22;i++)for(let j=0;j<=10;j++){const p=point(i/22,j/10*2-1);points.push(p.x,p.y,p.z)}
 for(let i=0;i<22;i++)for(let j=0;j<10;j++){const a=i*11+j,b=a+11;indices.push(a,b,a+1,b,b+1,a+1)}
 petal.setAttribute('position',new THREE.Float32BufferAttribute(points,3));petal.setIndex(indices);petal.computeVertexNormals();
 for(const u of [-.72,-.36,0,.36,.72])for(let i=0;i<22;i++){const a=point(i/22,u),b=point((i+1)/22,u);veinPoints.push(a.x,a.y+.003,a.z,b.x,b.y+.003,b.z)}
 const veins=new THREE.BufferGeometry();veins.setAttribute('position',new THREE.Float32BufferAttribute(veinPoints,3));
 const leaf=new THREE.SphereGeometry(1,16,10),sphere=new THREE.SphereGeometry(1,16,12),ring=new THREE.RingGeometry(1.05,1.075,64);
 const stem=new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(.025,0,0),new THREE.Vector3(-.05,.5,.02),new THREE.Vector3(0,1,0)]),18,.018,6,false);
 return {petal,veins,leaf,sphere,ring,stem,dispose(){for(const g of [petal,veins,leaf,sphere,ring,stem])g.dispose()}};
}
export type CategoryAssets=ReturnType<typeof createCategoryAssets>;
export function createCategoryPlant(assets:CategoryAssets,spec:CategoryFlower,seed:number){
 const group=new THREE.Group(),crown=new THREE.Group();crown.rotation.set(spec.kind==='bellflower'?-.9:.82,seed*.18,spec.kind==='bellflower'?Math.PI:Math.sin(seed)*.06);group.add(crown);
 const tint=new THREE.Color(spec.color),petalMaterial=new THREE.MeshStandardMaterial({color:tint,transparent:true,opacity:.8,side:THREE.DoubleSide,depthWrite:false,metalness:.08,roughness:.45,emissive:tint,emissiveIntensity:.16});
 const veinMaterial=new THREE.LineBasicMaterial({color:tint.clone().lerp(new THREE.Color('#ffffff'),.65),transparent:true,opacity:.56,depthWrite:false});
 const stemMaterial=new THREE.MeshStandardMaterial({color:'#72b98f',emissive:'#244c36',emissiveIntensity:.28,roughness:.6,transparent:true});
 const coreMaterial=new THREE.MeshStandardMaterial({color:spec.kind==='sunflower'?'#5e3924':spec.kind==='daisy'?'#e9c55c':'#f2ddb4',roughness:.6,emissive:'#473d1a',emissiveIntensity:.2});
 const haloMaterial=new THREE.MeshBasicMaterial({color:tint.clone().lerp(new THREE.Color('#ffffff'),.5),transparent:true,opacity:.8,side:THREE.DoubleSide,depthWrite:false});
 const lobes:THREE.Group[]=[];
 for(let i=0;i<spec.petals;i++){const lobe=new THREE.Group();lobe.rotation.y=i/spec.petals*Math.PI*2;const widthScale=spec.kind==='iris'&&i%2===0?.75:1;lobe.scale.z=widthScale;lobe.add(new THREE.Mesh(assets.petal,petalMaterial),new THREE.LineSegments(assets.veins,veinMaterial));crown.add(lobe);lobes.push(lobe)}
 const stem=new THREE.Mesh(assets.stem,stemMaterial);group.add(stem);
 const leaves:THREE.Mesh[]=[];
 for(let i=0;i<4;i++){const leaf=new THREE.Mesh(assets.leaf,stemMaterial);leaf.rotation.z=(i%2?-.8:.8);leaf.rotation.y=i*.8;group.add(leaf);leaves.push(leaf)}
 const center=new THREE.Mesh(assets.sphere,coreMaterial);crown.add(center);
 const bud=new THREE.Mesh(assets.sphere,petalMaterial);group.add(bud);
 // This small growing tip also gives early seedlings the same reliable picking target.
 const tip=new THREE.Mesh(assets.sphere,stemMaterial);tip.scale.setScalar(.06);group.add(tip);
 const halo=new THREE.Mesh(assets.ring,haloMaterial);halo.rotation.x=.1;halo.visible=false;group.add(halo);
 function setGrowth(g:GardenGrowth){
  stem.scale.set(1+g.openness*.5,g.stemHeight,1+g.openness*.5);stem.position.y=-g.stemHeight;
  crown.visible=g.count>=2;crown.scale.setScalar(g.bloomSize);crown.position.y=0;
  for(let i=0;i<lobes.length;i++){const closed=1.40,open=spec.kind==='tulip'?.35:spec.kind==='bellflower'?.18:spec.kind==='iris'&&i%2===0?.42:.03;lobes[i].rotation.z=closed+(open-closed)*g.openness}
  center.scale.set(spec.disc,g.openness<.3?.025:.075,spec.disc);center.visible=g.openness>.25;
  bud.visible=g.count>=2&&g.openness<.35;bud.scale.set(.13*g.bloomSize,.40*g.bloomSize,.13*g.bloomSize);bud.position.y=.18*g.bloomSize;
  tip.visible=g.count<2;
  for(let i=0;i<leaves.length;i++){const leaf=leaves[i],side=i%2?1:-1;leaf.visible=i<2||g.count>1;leaf.scale.set(g.leafSize*(i<2?.65:.5),g.leafSize*.15,g.leafSize*.28);leaf.position.set(side*g.leafSize*.35,-g.stemHeight*(i<2?.36:.72),0)}
  halo.scale.setScalar(Math.max(.32,g.bloomSize));
 }
 return {group,crown,halo,petalMaterial,veinMaterial,stemMaterial,setGrowth,dispose(){for(const m of [petalMaterial,veinMaterial,stemMaterial,coreMaterial,haloMaterial])m.dispose()}};
}
