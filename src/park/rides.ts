import * as T from 'three'
import { rideSeatPose } from './shared.ts'
import type { RideId } from './shared.ts'
const materials = new Map<string,T.MeshStandardMaterial>()
function material(color:string){if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.38,metalness:.18}));return materials.get(color)!}
function mesh(parent:T.Object3D,geometry:T.BufferGeometry,color:string,x=0,y=0,z=0){const m=new T.Mesh(geometry,material(color));m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;parent.add(m);return m}
function ball(p:T.Object3D,c:string,x:number,y:number,z:number,sx:number,sy:number,sz:number){const m=mesh(p,new T.SphereGeometry(1,16,12),c,x,y,z);m.scale.set(sx,sy,sz);return m}
function cylinder(p:T.Object3D,c:string,r:number,h:number,x=0,y=0,z=0){return mesh(p,new T.CylinderGeometry(r,r,h,40),c,x,y,z)}
function beam(p:T.Object3D,c:string,a:number[],b:number[],r=.07){const start=new T.Vector3(...a),end=new T.Vector3(...b),d=end.clone().sub(start);const m=cylinder(p,c,r,d.length());m.position.copy(start.add(end).multiplyScalar(.5));m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return m}
function bulbs(p:T.Object3D,r:number,y:number,count=24){for(let i=0;i<count;i++){const a=i/count*Math.PI*2;const b=ball(p,'#ffe0a1',Math.cos(a)*r,y,Math.sin(a)*r,.055,.055,.055);b.material=new T.MeshStandardMaterial({color:'#ffe3a5',emissive:'#ffb54b',emissiveIntensity:1.3})}}
function horse(){const g=new T.Group();ball(g,'#fff0cc',0,-.18,0,.22,.25,.48);ball(g,'#fff0cc',0,.10,.32,.15,.33,.18);ball(g,'#fff0cc',0,.34,.42,.16,.16,.24);ball(g,'#c47b56',0,.27,.29,.17,.25,.05);for(const x of[-.13,.13]){ball(g,'#fff0cc',x,.52,.35,.05,.12,.05);ball(g,'#352e42',x,.39,.49,.025,.025,.025);for(const z of[-.3,.3]){beam(g,'#fff0cc',[x,-.25,z],[x,-.58,z+.12],.065);ball(g,'#bb7757',x,-.6,z+.12,.075,.08,.1)}}ball(g,'#a13d54',0,.02,-.07,.24,.065,.24);beam(g,'#c47b56',[0,-.1,-.43],[0,-.42,-.65],.08);return g}
export function makeRide3D(id:RideId){
 const root=new T.Group(),moving=new T.Group();root.add(moving)
 const horses:T.Group[]=[],cups:T.Group[]=[]
 const showLights:T.Mesh[]=[],palette=['#ff398e','#37bfff','#ffbd29','#8c48ff']
 const glow=(position:T.Vector3,index:number)=>{
  const m=new T.Mesh(new T.SphereGeometry(.075,8,6),new T.MeshStandardMaterial({color:palette[index%4],emissive:palette[index%4],emissiveIntensity:0,toneMapped:false}));m.position.copy(position);root.add(m);showLights.push(m)
 }
 for(let i=0;i<64;i++){const a=i/64*Math.PI*2;glow(new T.Vector3(Math.cos(a)*3.4,.48,Math.sin(a)*3.4),i)}
 if(id==='carousel')for(let i=0;i<48;i++){const a=i/48*Math.PI*2;glow(new T.Vector3(Math.cos(a)*3.51,4.3,Math.sin(a)*3.51),i)}
 if(id==='viking')for(const z of[-1.42,1.42])for(const side of[-1,1])for(let i=0;i<=22;i++){const t=i/22;glow(new T.Vector3(side*3.2*(1-t),.15+5.25*t,z+Math.sign(z)*.18),i)}
 const wash=new T.PointLight(id==='viking'?'#78cfff':'#ff96cf',0,10,2);wash.position.set(0,2.8,0);root.add(wash)
 if(id==='carousel'){
  cylinder(root,'#9c3d53',3.25,.3,0,.22);cylinder(root,'#eab65e',3.3,.10,0,.4);bulbs(root,3.28,.27)
  cylinder(root,'#dba55c',.22,4.4,0,2.5)
  const canopy=new T.Group();root.add(canopy)
  for(let i=0;i<16;i++){const part=mesh(canopy,new T.ConeGeometry(3.5,1.65,4,1,false,i*Math.PI/8,Math.PI/8),i%2?'#e8b45e':'#b74c56',0,5.05);part.material.side=T.DoubleSide}
  cylinder(root,'#e5ad54',3.5,.18,0,4.24);bulbs(root,3.48,4.18,40);ball(root,'#e9bd65',0,6,0,.18,.25,.18)
  for(let i=0;i<8;i++){const h=horse();root.add(h);horses.push(h)}
 }else if(id==='viking'){
  for(const z of[-1.4,1.4]){beam(root,'#267c86',[-3.2,.15,z],[0,5.4,z],.15);beam(root,'#267c86',[3.2,.15,z],[0,5.4,z],.15);beam(root,'#dcb568',[-2.1,2,z],[2.1,2,z],.065)}
  beam(root,'#eab95e',[0,5.4,-1.5],[0,5.4,1.5],.18)
  moving.position.y=5.4
  const hull=new T.Shape();hull.moveTo(-2.75,-3.4);hull.quadraticCurveTo(-2.1,-4.7,0,-4.55);hull.quadraticCurveTo(2.1,-4.7,2.75,-3.4);hull.lineTo(2.05,-3.7);hull.lineTo(-2.05,-3.7);hull.closePath()
  mesh(moving,new T.ExtrudeGeometry(hull,{depth:1.7,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.08,bevelThickness:.08}),'#ae3049',0,0,-.85)
  for(const z of[-.9,.9]){beam(moving,'#e9b95c',[-2.5,-3.4,z],[2.5,-3.4,z],.06);beam(moving,'#cd9c54',[0,0,z],[-1.7,-3.7,z],.06);beam(moving,'#cd9c54',[0,0,z],[1.7,-3.7,z],.06);for(const x of[-1.6,-.8,0,.8,1.6]){const ring=mesh(moving,new T.TorusGeometry(.14,.035,8,20),'#e9b95c',x,-4.05,z);ring.rotation.x=0}}
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.8
    mesh(moving,new T.BoxGeometry(.55,.13,1.5),'#dbae69',x,-3.72)
    mesh(moving,new T.BoxGeometry(.06,.4,1.5),'#eacda0',x+Math.sign(x)*.28,-3.5)
  }
 }else{
  cylinder(root,'#738dad',3.4,.27,0,.2);cylinder(root,'#e6b6b7',3.45,.09,0,.36);bulbs(root,3.4,.25,36)
  cylinder(root,'#e8bf80',.35,1.4,0,1);ball(root,'#f4d9c7',0,1.85,0,.55,.65,.55);ball(root,'#b65670',0,2.35,0,.25,.3,.25)
  for(let i=0;i<4;i++){
   const cup=new T.Group();root.add(cup);cups.push(cup);const color=['#efb271','#b882aa','#83bcb6','#9c9bcb'][i]!
   cylinder(cup,'#fff1d8',.97,.07,0,.07)
   const stripe=mesh(cup,new T.RingGeometry(.84,.96,12,1,0,.65),color,0,.11);stripe.rotation.x=-Math.PI/2
   const profile=[new T.Vector2(.35,.12),new T.Vector2(.55,.19),new T.Vector2(.76,.45),new T.Vector2(.82,.9),new T.Vector2(.78,.94),new T.Vector2(.72,.88),new T.Vector2(.66,.4),new T.Vector2(.3,.25)]
   mesh(cup,new T.LatheGeometry(profile,40),color)
   const handle=mesh(cup,new T.TorusGeometry(.3,.075,10,28),'#ffe7ce',.86,.55,0);handle.rotation.y=Math.PI/2
   const lip=mesh(cup,new T.TorusGeometry(.8,.035,8,40),'#fff0d5',0,.91);lip.rotation.x=Math.PI/2
   cylinder(cup,'#efd5b4',.21,.06,0,.72);cylinder(cup,'#c39c71',.04,.5,0,.45)
   for(let j=0;j<12;j++){const a=j*Math.PI/6;ball(cup,'#fff1d6',Math.cos(a)*.765,.62,Math.sin(a)*.765,.045,.06,.045)}
  }
 }
 return {root,update(seconds:number,cupAngles:readonly number[]=Array(4).fill(seconds*1.15),cupOrbit=seconds*.5,night=false){
  wash.intensity=night?12:0;showLights.forEach((m,i)=>{const material=m.material as T.MeshStandardMaterial;material.emissiveIntensity=night?1.1+Math.sin(seconds*1.8+i*.22)*.35:0;m.visible=night})
  if(id==='carousel')horses.forEach((h,i)=>{const p=rideSeatPose(id,i,seconds);h.position.set(p.x,p.y,p.z);h.rotation.y=p.yaw})
  // Poles stay vertical while the horses bob.
  if(id==='viking')moving.rotation.z=Math.sin(seconds*.92)*.66
  if(id==='cups')cups.forEach((c,i)=>{const a=cupOrbit+i*Math.PI/2;c.position.set(Math.cos(a)*2.15,.42,Math.sin(a)*2.15);c.rotation.y=cupAngles[i]!})
 },init(){if(id==='carousel'){for(let i=0;i<8;i++){const pole=cylinder(horses[i]!,'#d5aa67',.035,3.15,0,1.15,.36);pole.userData.pole=true}}}}
}
