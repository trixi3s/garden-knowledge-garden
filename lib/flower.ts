import * as THREE from 'three';

/** Procedural, pickable botanical geometry. No model/image downloads. */
export function createFlowerAssets(){
 const petal=new THREE.BufferGeometry(),positions:number[]=[],colors:number[]=[],indices:number[]=[];
 const rows=26,columns=12,inner=new THREE.Color('#bf8baa'),outer=new THREE.Color('#b4eee5');
 const point=(t:number,u:number)=>new THREE.Vector3(.05+t*.91,.04+Math.sin(t*Math.PI)*.19+t*t*.3+Math.pow(Math.abs(u),2)*.22,u*.64*Math.pow(Math.sin(Math.PI*t),.72));
 for(let i=0;i<=rows;i++)for(let j=0;j<=columns;j++){
  const t=i/rows,u=j/columns*2-1,p=point(t,u),color=inner.clone().lerp(outer,Math.min(1,t*.7+Math.abs(u)*.5));
  positions.push(p.x,p.y,p.z);colors.push(color.r,color.g,color.b);
 }
 for(let i=0;i<rows;i++)for(let j=0;j<columns;j++){const a=i*(columns+1)+j,b=a+columns+1;indices.push(a,b,a+1,b,b+1,a+1)}
 petal.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));petal.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));petal.setIndex(indices);petal.computeVertexNormals();
 const veinPoints:number[]=[];
 for(const u of [-.9,-.6,-.3,0,.3,.6,.9])for(let i=0;i<25;i++){const a=point(i/25,u),b=point((i+1)/25,u);veinPoints.push(a.x,a.y+.004,a.z,b.x,b.y+.004,b.z)}
 const veins=new THREE.BufferGeometry();veins.setAttribute('position',new THREE.Float32BufferAttribute(veinPoints,3));
 const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(.04,-1.35,-.08),new THREE.Vector3(-.07,-.9,0),new THREE.Vector3(-.025,-.4,.025),new THREE.Vector3(0,0,0)]);
 const stem=new THREE.TubeGeometry(curve,30,.014,6,false),sphere=new THREE.SphereGeometry(1,12,10),ring=new THREE.RingGeometry(1.02,1.035,80);
 return {petal,veins,stem,sphere,ring,dispose(){for(const g of [petal,veins,stem,sphere,ring])g.dispose()}};
}
export type FlowerAssets=ReturnType<typeof createFlowerAssets>;
export function createFlower(assets:FlowerAssets,color:string,seed=0){
 const group=new THREE.Group(),crown=new THREE.Group();crown.rotation.set(.72,seed*.27,.1*Math.sin(seed));group.add(crown);
 const tint=new THREE.Color(color),petalMaterial=new THREE.MeshStandardMaterial({color:tint,vertexColors:true,side:THREE.DoubleSide,transparent:true,opacity:.68,roughness:.34,metalness:.24,emissive:tint,emissiveIntensity:.12,depthWrite:false});
 const veinMaterial=new THREE.LineBasicMaterial({color:'#d2fff1',transparent:true,opacity:.5,depthWrite:false});
 const stemMaterial=new THREE.MeshStandardMaterial({color:'#75b6a1',roughness:.6,metalness:.15,emissive:'#32574f',emissiveIntensity:.22});
 const coreMaterial=new THREE.MeshBasicMaterial({color:'#ecf0b8'}),haloMaterial=new THREE.MeshBasicMaterial({color:'#a5ffe1',transparent:true,opacity:.75,side:THREE.DoubleSide,depthWrite:false});
 for(let i=0;i<7;i++){
  const lobe=new THREE.Group();lobe.rotation.y=i/7*Math.PI*2+seed*.12;lobe.rotation.z=(i%2)*.12;
  const mesh=new THREE.Mesh(assets.petal,petalMaterial),veins=new THREE.LineSegments(assets.veins,veinMaterial);lobe.add(mesh,veins);crown.add(lobe);
 }
 const stem=new THREE.Mesh(assets.stem,stemMaterial);group.add(stem);
 for(let i=0;i<2;i++){
  const leaf=new THREE.Group();leaf.position.set(-.045,-.65-i*.36,0);leaf.rotation.set(.5,i?Math.PI:.1,i?-.12:.32);leaf.scale.set(.65,.48,.35);
  leaf.add(new THREE.Mesh(assets.petal,stemMaterial),new THREE.LineSegments(assets.veins,veinMaterial));group.add(leaf);
 }
 const center=new THREE.Mesh(assets.sphere,coreMaterial);center.scale.set(.12,.075,.12);crown.add(center);
 for(let i=0;i<6;i++){
  const a=i/6*Math.PI*2,tip=new THREE.Vector3(Math.cos(a)*.13,.37+(i%2)*.08,Math.sin(a)*.13),stalk=new THREE.Mesh(assets.stem,stemMaterial);
  stalk.scale.set(.3,.3,.3);stalk.position.copy(tip);crown.add(stalk);
  const anther=new THREE.Mesh(assets.sphere,coreMaterial);anther.scale.set(.022,.055,.022);anther.position.copy(tip);crown.add(anther);
 }
 const halo=new THREE.Mesh(assets.ring,haloMaterial);halo.visible=false;halo.rotation.x=.14;group.add(halo);
 return {group,crown,halo,petalMaterial,veinMaterial,stemMaterial,dispose(){for(const m of [petalMaterial,veinMaterial,stemMaterial,coreMaterial,haloMaterial])m.dispose()}};
}
