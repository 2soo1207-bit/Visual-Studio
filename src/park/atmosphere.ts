import * as T from 'three'
import { SHOP } from './shared.ts'
function mat(color:string){return new T.MeshStandardMaterial({color,roughness:.65})}
function mesh(p:T.Object3D,g:T.BufferGeometry,c:string,x=0,y=0,z=0){const m=new T.Mesh(g,mat(c));m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;p.add(m);return m}
function ball(p:T.Object3D,c:string,x:number,y:number,z:number,a:number,b=a,d=a){const m=mesh(p,new T.SphereGeometry(1,20,14),c,x,y,z);m.scale.set(a,b,d);return m}
function box(p:T.Object3D,c:string,x:number,y:number,z:number,a:number,b:number,d:number){return mesh(p,new T.BoxGeometry(a,b,d),c,x,y,z)}
function tex(canvas:HTMLCanvasElement){const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;return t}
export function eveningSky(night=false){
 const c=document.createElement('canvas');c.width=1200;c.height=900;const g=c.getContext('2d')!,bg=g.createLinearGradient(0,0,0,900);bg.addColorStop(0,night?'#101d44':'#81c8ee');bg.addColorStop(.7,night?'#39446f':'#def1fa');bg.addColorStop(1,night?'#9c7b99':'#f8e9da');g.fillStyle=bg;g.fillRect(0,0,1200,900)
 for(const [x,y,r] of [[100,160,65],[1040,80,90],[850,340,50],[270,430,45]]){g.fillStyle=night?'#8c95bb55':'#ffffffbb';for(let i=0;i<5;i++){g.beginPath();g.ellipse(x!+(i-2)*r!*.65,y!+(i%2)*18,r!,r!*.5,0,0,Math.PI*2);g.fill()}}
 if(night){g.fillStyle='#fff1ce';g.beginPath();g.arc(990,150,40,0,Math.PI*2);g.fill();for(let i=0;i<100;i++){g.globalAlpha=.3+(i%6)*.1;g.beginPath();g.arc((i*137)%1200,(i*79)%650,1+(i%3)*.4,0,Math.PI*2);g.fill()}g.globalAlpha=1}
 return tex(c)
}
export function boardwalkMaterial(){
 const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d')!;g.fillStyle='#ece3d4';g.fillRect(0,0,512,512)
 for(let y=0;y<512;y+=64)for(let x=-32;x<512;x+=64){g.fillStyle=(x+y)%128?'#e5dacb':'#f2e9db';g.fillRect(x+(y%128?32:0)+2,y+2,60,60)}
 const map=tex(c);map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(5,5);return new T.MeshStandardMaterial({map,roughness:.88})
}
/** Raccoon park hosts: rounded ears, eye mask, striped tail and parade costumes. */
function raccoon(g:T.Group,girl:boolean){
 const brown='#a36b3e',cream='#fff0d4',clothes=girl?'#e85b90':'#418ad3'
 ball(g,brown,0,.85,0,.46,.62,.35);ball(g,clothes,0,.65,.06,.45,.38,.36)
 ball(g,brown,0,1.68,0,.65,.58,.49)
 for(const s of[-1,1]){ball(g,brown,s*.48,2.12,0,.23);ball(g,cream,s*.48,2.13,.14,.135);ball(g,'#63452e',s*.26,1.74,.42,.25,.19,.085);ball(g,'#fffef4',s*.24,1.76,.485,.115,.14,.055);ball(g,'#302c2a',s*.22,1.77,.53,.055,.08,.035);ball(g,cream,s*.3,.19,.12,.21,.17,.29);const arm=ball(g,brown,s*.57,1.06,.05,.17,.35,.18);arm.rotation.z=s*.45;ball(g,cream,s*.69,.83,.09,.19)}
 ball(g,cream,0,1.48,.43,.38,.24,.17);ball(g,'#332c2a',0,1.61,.59,.12,.085,.07);ball(g,'#8f3f45',0,1.35,.57,.11,.045,.02)
 const tail=new T.Group();tail.position.set(.35,.55,-.2);tail.rotation.z=-.8;g.add(tail);for(let i=0;i<6;i++)ball(tail,i%2?'#614431':brown,0,i*.17,-.2,.19,.16,.2)
 if(girl){for(const s of[-1,1])ball(g,'#ee568b',s*.17,2.25,.25,.20,.12,.09);ball(g,'#ffd9e7',0,2.25,.3,.07)}else{const hat=mesh(g,new T.CylinderGeometry(.33,.36,.28,24),'#418ad3',0,2.22);hat.rotation.z=-.12;mesh(g,new T.CylinderGeometry(.48,.48,.045,32),'#f3cc56',0,2.1);for(const s of[-1,1])ball(g,'#e64e63',s*.12,1.17,.36,.14,.08,.06)}
}
export function addEveningDecor(scene:T.Scene){
 const decor=new T.Group();scene.add(decor)
 for(const [x,z] of [[-4,1.5],[4,1.5],[-12,7],[12,7],[0,-10]]){
  mesh(decor,new T.CylinderGeometry(.04,.065,2.8,12),'#71829b',x,1.4,z)
  const bulb=ball(decor,'#ffe3ac',x!,2.9,z!,.14);(bulb.material as T.MeshStandardMaterial).emissive.set('#ffd18c');(bulb.material as T.MeshStandardMaterial).emissiveIntensity=1.2
  const light=new T.PointLight('#ffd5a2',0,12,2);light.position.set(x!,2.8,z!);light.userData.nightLamp=true;decor.add(light)
 }
 const shop=new T.Group();shop.position.set(SHOP.x,0,SHOP.z);decor.add(shop)
 box(shop,'#f7e6d1',0,.65,-.3,3,1.3,1.5)
 box(shop,'#dda986',0,1.25,.85,3.2,.16,.65)
 for(const x of[-1.42,1.42])box(shop,'#f2d6ac',x,1.8,.6,.12,1.4,.12)
 for(let i=0;i<8;i++){const awning=box(shop,i%2?'#fff1d3':'#eb8f9f',-1.58+i*.45,2.6,.4,.45,.12,2.2);awning.rotation.x=.09}
 const sign=document.createElement('canvas');sign.width=512;sign.height=128;const ctx=sign.getContext('2d')!;ctx.fillStyle='#fff3d8';ctx.fillRect(0,0,512,128);ctx.fillStyle='#9b6877';ctx.font='bold 48px Arial';ctx.textAlign='center';ctx.fillText('SNACK · 매점',256,82)
 const plate=new T.Mesh(new T.PlaneGeometry(2.5,.625),new T.MeshBasicMaterial({map:tex(sign),side:T.DoubleSide}));plate.position.set(0,3.05,.7);shop.add(plate)
 for(const x of[-1,1])box(shop,'#e2c89c',x,2.8,.65,.05,.65,.05)
 for(let i=0;i<5;i++) {const stick=mesh(shop,new T.CylinderGeometry(.035,.035,.42,8),'#d79b52',-.9+i*.11,1.55,.85);stick.rotation.z=.1*(i-2)}
 for(const x of[.6,.95]){mesh(shop,new T.CylinderGeometry(.012,.012,.38,8),'#d9bc91',x,1.5,.84);ball(shop,'#efb4d1',x,1.84,.84,.15,.23,.15)}
 const entrance=new T.Mesh(new T.RingGeometry(.42,.48,32),new T.MeshBasicMaterial({color:'#e5b879',side:T.DoubleSide}));entrance.rotation.x=-Math.PI/2;entrance.position.set(SHOP.entrance.x,.07,SHOP.entrance.z);decor.add(entrance)
 const castle=new T.Group();castle.position.set(0,0,-11.7);decor.add(castle)
 box(castle,'#f7e4cd',0,1.8,0,5.3,3.6,2)
 // An inset arched gateway and carved window surrounds.
 box(castle,'#c19c8b',0,1.05,1.03,1.55,2.1,.08);ball(castle,'#c19c8b',0,2.05,1.03,.775,.65,.06)
 box(castle,'#94b7cb',0,1.1,1.09,1.25,1.9,.06);ball(castle,'#94b7cb',0,2,1.09,.625,.5,.04)
 for(const [x,z,h,r] of [[-3,0,4.4,.85],[3,0,4.4,.85],[-1.5,-.7,5.7,.7],[1.5,-.7,5.7,.7],[0,-.7,7,1]]){
  mesh(castle,new T.CylinderGeometry(r,r,h,24),'#f8e5d4',x,h/2,z)
  mesh(castle,new T.CylinderGeometry(r!*1.12,r!*1.12,.18,24),'#efbca6',x,h,z)
  mesh(castle,new T.ConeGeometry(r!*1.35,1.8,32),'#537bc5',x,h!+.9,z)
  mesh(castle,new T.CylinderGeometry(.025,.025,.65,8),'#d6aa4b',x,h!+2,z)
  const flag=mesh(castle,new T.PlaneGeometry(.5,.26),'#ef7ca3',x!+.24,h!+2.15,z);(flag.material as T.Material).side=T.DoubleSide
  for(let y=1.4;y<h!-.4;y+=1.25){box(castle,'#91b7cd',x!,y,z!+r!,.28,.6,.04);ball(castle,'#91b7cd',x!,y+.3,z!+r!,.14,.17,.03)}
 }
 for(const side of[-1,1]){
  const mascot=new T.Group();mascot.position.set(side*3.7,.25,1.7);mascot.rotation.y=-side*.25;decor.add(mascot);raccoon(mascot,side===1)
  mesh(decor,new T.CylinderGeometry(.95,1,.25,32),'#e5bad4',side*3.7,.12,1.7)
  for(let i=0;i<4;i++){
   const x=side*(5+i*2.6),z=-10.4
   mesh(decor,new T.CylinderGeometry(.05,.07,3.4,10),'#f1ce73',x,1.7,z)
   const banner=box(decor,i%2?'#ef87ab':'#81a8dc',x,2.65,z,.62,1.05,.04);banner.rotation.z=.08*side
   ball(decor,'#ffe5a5',x,3.45,z,.10)
  }
  const balloons=new T.Group();balloons.position.set(side*12,0,6);decor.add(balloons)
  for(let i=0;i<4;i++){const x=(i-1.5)*.28,y=2.4+(i%2)*.4;ball(balloons,['#efa1b8','#88bbdb','#f4ce6c','#ad9dd9'][i]!,x,y,0,.24,.31,.24);const curve=new T.LineCurve3(new T.Vector3(0,.3,0),new T.Vector3(x,y-.3,0));mesh(balloons,new T.TubeGeometry(curve,1,.008,4,false),'#baad9a')}
 }
}
