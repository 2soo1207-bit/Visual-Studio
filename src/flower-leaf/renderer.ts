import * as T from 'three'
import { randomFrom } from './simulation.ts'
import type { BotanicalSimulation,Organ } from './simulation.ts'

type Part={mesh:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;group:T.Group;lastX:number;lastY:number;vein?:T.Line;veinMaterial?:T.LineBasicMaterial}
export class BotanicalRenderer {
  private host:HTMLElement
  private renderer:T.WebGLRenderer
  private scene=new T.Scene()
  private camera=new T.OrthographicCamera(-.5,.5,.5,-.5,.01,10)
  private plant=new T.Group()
  private parts=new Map<number,Part>()
  private softCanvas=document.createElement('canvas')
  private sky:CanvasRenderingContext2D
  private textures:T.CanvasTexture[]=[]
  private light=new T.DirectionalLight('#fff3d1',3)
  private fill=new T.HemisphereLight('#eaf6ff','#74674b',2)
  private width=0
  private height=0
  private observer:ResizeObserver
  private signature=''
  markers=true
  constructor(host:HTMLElement){
    this.host=host;this.renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'})
    this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));this.renderer.setClearColor(0,0);this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.13
    this.renderer.domElement.className='fl-object';this.renderer.domElement.setAttribute('aria-label','집어 당겨 떼어낼 수 있는 입체 꽃과 잎')
    this.softCanvas.className='fl-weather';this.softCanvas.setAttribute('aria-hidden','true');this.sky=this.softCanvas.getContext('2d')!
    host.append(this.softCanvas,this.renderer.domElement);this.camera.position.z=3
    this.light.position.set(-1,2,3);this.scene.add(this.light,this.fill,new T.DirectionalLight('#c2d8ef',.6));this.scene.add(this.plant)
    this.textures=[this.surfaceTexture(false),this.surfaceTexture(true)]
    this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(host);this.resize()
  }
  resize(){
    this.width=this.host.clientWidth;this.height=this.host.clientHeight;if(!this.width||!this.height)return
    const aspect=this.width/this.height;this.camera.left=-aspect/2;this.camera.right=aspect/2;this.camera.updateProjectionMatrix();this.renderer.setSize(this.width,this.height)
    const dpr=Math.min(devicePixelRatio||1,1.5);this.softCanvas.width=Math.round(this.width*dpr);this.softCanvas.height=Math.round(this.height*dpr);this.sky.setTransform(dpr,0,0,dpr,0,0)
  }
  private surfaceTexture(leaf:boolean){
    const canvas=document.createElement('canvas');canvas.width=256;canvas.height=512;const c=canvas.getContext('2d')!,rand=randomFrom(leaf?513:257)
    const g=c.createLinearGradient(0,512,210,0)
    if(leaf){g.addColorStop(0,'#2b6b24');g.addColorStop(.45,'#4f9a32');g.addColorStop(1,'#90be4b')}
    else{g.addColorStop(0,'#d7cdae');g.addColorStop(.18,'#f3eee1');g.addColorStop(.6,'#fffdf5');g.addColorStop(1,'#e8edef')}
    c.fillStyle=g;c.fillRect(0,0,256,512)
    if(leaf){
      c.strokeStyle='#d4dc7e80';c.lineWidth=3;c.beginPath();c.moveTo(128,512);c.quadraticCurveTo(123,220,128,0);c.stroke()
      for(let y=35;y<500;y+=39){for(const side of [-1,1]){c.strokeStyle='#b6cc7660';c.lineWidth=1.15;c.beginPath();c.moveTo(128,y+30);c.bezierCurveTo(128+side*26,y+18,128+side*75,y-24,128+side*120,y-65);c.stroke()}}
    }else{
      for(let i=0;i<38;i++){
        const x=8+i/38*240;c.lineWidth=.4+rand()*.8;c.strokeStyle=i%3===0?'#acaeab30':'#ffffffa0';c.beginPath();c.moveTo(128+(x-128)*.25,512);c.bezierCurveTo(x,375,x+(rand()-.5)*12,140,x,0);c.stroke()
      }
    }
    for(let i=0;i<2600;i++){c.fillStyle=leaf?'#ffffff09':'#8d897707';c.fillRect(rand()*256,rand()*512,.5+rand(),1+rand()*2)}
    const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;return texture
  }
  private geometry(organ:Organ){
    const geometry=new T.BufferGeometry(),positions:number[]=[],uv:number[]=[],indices:number[]=[],rows=24,columns=10
    for(let row=0;row<=rows;row++)for(let col=0;col<=columns;col++){positions.push(0,0,0);uv.push(col/columns,row/rows)}
    for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){const a=row*(columns+1)+col,b=a+columns+1;indices.push(a,b,a+1,a+1,b,b+1)}
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setIndex(indices);this.bendGeometry(geometry,organ);return geometry
  }
  private bendGeometry(geometry:T.BufferGeometry,organ:Organ){
    const positions=geometry.getAttribute('position') as T.BufferAttribute,rows=24,columns=10,c=Math.cos(organ.angle),s=Math.sin(organ.angle)
    const bx=organ.bend.x*c+organ.bend.y*s,by=organ.bend.x*s-organ.bend.y*c
    for(let row=0;row<=rows;row++)for(let col=0;col<=columns;col++){
      const t=row/rows,v=col/columns*2-1,profile=Math.pow(Math.max(.00001,Math.sin(Math.PI*t)),organ.kind==='flower'?.55:.8)
      const flutter=Math.sin(t*9+organ.seed)*.0025*t,weight=t**1.7
      const x=organ.length*t+bx*weight,y=organ.width*profile*v+by*weight
      const cup=organ.width*(organ.kind==='flower'?.30:.46)*(1-v*v)*Math.sin(Math.PI*t)
      const z=cup+organ.length*.07*Math.sin(t*Math.PI)+organ.length*.09*t**4+Math.abs(organ.bend.x+organ.bend.y)*.14*t*t+flutter+Math.sin(v*8+t*3)*.001*t
      positions.setXYZ(row*(columns+1)+col,x,y,z)
    }
    positions.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingSphere()
  }
  private clearPlant(){
    this.plant.traverse(object=>{const mesh=object as T.Mesh;if(mesh.geometry)mesh.geometry.dispose();if(mesh.material){const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];for(const material of materials)material.dispose()}})
    this.plant.clear();this.parts.clear()
  }
  private build(model:BotanicalSimulation){
    this.clearPlant();const aspect=model.aspect,cx=aspect*.5
    const at=(x:number,y:number,z=0)=>{const p=model.place({x,y});return new T.Vector3(p.x-aspect/2,.5-p.y,z*model.layoutScale)}
    const stemPoints=model.mode==='flower'?[at(cx,.82),at(cx+.016,.68),at(cx-.006,.55,.001),at(cx,.43,.002)]:[at(cx,.81),...model.organs.slice().sort((a,b)=>b.base.y-a.base.y).map(o=>new T.Vector3(o.base.x-aspect/2,.5-o.base.y,0)),at(cx,.275)]
    const stem=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(stemPoints),50,(model.mode==='flower'?.0028:.0035)*model.layoutScale,8,false),new T.MeshStandardMaterial({color:'#527134',roughness:.76}));this.plant.add(stem)
    if(model.mode==='flower'){
      const center=new T.Group();center.position.set(model.center.x-aspect/2,.5-model.center.y,.027*model.layoutScale);center.scale.setScalar(model.layoutScale)
      const heart=new T.Mesh(new T.SphereGeometry(.037,40,24),new T.MeshStandardMaterial({color:'#e3a522',roughness:.86}));heart.scale.z=.58;center.add(heart)
      const rand=randomFrom(71),seeds=new T.InstancedMesh(new T.SphereGeometry(.0015,6,5),new T.MeshStandardMaterial({color:'#f8c631',roughness:.84}),650),matrix=new T.Matrix4(),color=new T.Color()
      for(let i=0;i<650;i++){
        const r=Math.sqrt((i+.5)/650)*.036,angle=i*2.399963,x=Math.cos(angle)*r,y=Math.sin(angle)*r,z=Math.sqrt(Math.max(0,1-r*r/(.037*.037)))*.022
        matrix.makeTranslation(x,y,z);seeds.setMatrixAt(i,matrix);color.setHSL(.105+rand()*.035,.72,.39+rand()*.16);seeds.setColorAt(i,color)
      }
      center.add(seeds);this.plant.add(center)
    }
    for(const organ of model.organs){
      const group=new T.Group(),material=new T.MeshStandardMaterial({map:this.textures[organ.kind==='flower'?0:1],color:organ.kind==='flower'?'#fffef6':'#c6e3a3',roughness:organ.kind==='flower'?.72:.52,metalness:0,side:T.DoubleSide})
      const mesh=new T.Mesh(this.geometry(organ),material);group.add(mesh);this.plant.add(group)
      if(organ.kind==='leaf'){
        const vein=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3(organ.length,.001,.007)]),new T.LineBasicMaterial({color:'#91ae4f'}));group.add(vein)
        this.parts.set(organ.id,{mesh,group,lastX:Infinity,lastY:Infinity,vein,veinMaterial:vein.material})
      }else this.parts.set(organ.id,{mesh,group,lastX:Infinity,lastY:Infinity})
    }
  }
  render(model:BotanicalSimulation,time:number){
    const signature=`${model.mode}:${model.organs[0]?.seed}:${model.aspect}`
    if(signature!==this.signature){this.signature=signature;this.build(model)}
    for(const organ of model.organs){
      const part=this.parts.get(organ.id)!;part.group.visible=organ.life>0&&organ.position.y<1.25
      const pos=organ.removed?organ.position:organ.base
      part.group.position.set(pos.x-model.aspect/2,.5-pos.y,organ.depth)
      part.group.rotation.set(organ.removed?organ.pitch:Math.sin(time*.0007+organ.seed)*.024,organ.removed?Math.sin(organ.pitch)*.7:0,-organ.angle+organ.rotation)
      if(Math.abs(part.lastX-organ.bend.x)+Math.abs(part.lastY-organ.bend.y)>.00025){this.bendGeometry(part.mesh.geometry,organ);part.lastX=organ.bend.x;part.lastY=organ.bend.y
        if(part.vein){const c=Math.cos(organ.angle),s=Math.sin(organ.angle);part.vein.geometry.dispose();part.vein.geometry=new T.BufferGeometry().setFromPoints(Array.from({length:25},(_,i)=>{const t=i/24;return new T.Vector3(organ.length*t+(organ.bend.x*c+organ.bend.y*s)*t**1.7,(organ.bend.x*s-organ.bend.y*c)*t**1.7,.002+organ.width*.46*Math.sin(t*Math.PI)+organ.length*.07*Math.sin(t*Math.PI)+organ.length*.09*t**4)}))}
      }
      const held=[...model.grips.values()].some(g=>g.organ===organ.id),hovered=model.hover.has(organ.id)
      part.mesh.material.emissive.set(held?'#777255':hovered?'#393d25':'#000000');part.mesh.material.emissiveIntensity=held?.18:.1
      part.mesh.material.transparent=organ.removed;part.mesh.material.opacity=organ.removed?Math.min(1,organ.life*3):1
      if(part.veinMaterial){part.veinMaterial.transparent=organ.removed;part.veinMaterial.opacity=part.mesh.material.opacity}
    }
    this.light.color.setRGB(1,.83+model.weather*.12,.73+model.weather*.17);this.light.intensity=1.8+model.weather*1.1+model.celebration*.6
    this.fill.intensity=1.1+model.weather*.7
    this.renderer.render(this.scene,this.camera);this.weather(model,time)
  }
  private cloud(x:number,y:number,size:number,dark:number){
    const c=this.sky
    for(let i=0;i<7;i++){
      const px=x+(i-3)*size*.24,py=y+Math.sin(i*1.7)*size*.12,r=size*(.28+Math.sin(i+1)*.04),g=c.createRadialGradient(px-r*.25,py-r*.4,0,px,py,r)
      g.addColorStop(0,`rgba(${Math.round(228-dark*117)},${Math.round(233-dark*111)},${Math.round(237-dark*99)},.94)`);g.addColorStop(.7,`rgba(${Math.round(222-dark*142)},${Math.round(228-dark*137)},${Math.round(236-dark*119)},.87)`);g.addColorStop(1,'rgba(117,133,154,0)')
      c.fillStyle=g;c.fillRect(px-r,py-r,r*2,r*2)
    }
  }
  private weather(model:BotanicalSimulation,time:number){
    const c=this.sky,w=this.width,h=this.height,warm=model.weather,cold=1-warm,ending=model.celebration,t=time*.001
    c.clearRect(0,0,w,h)
    if(warm>.01){
      c.save();c.globalAlpha=warm
      const x=w*.79,y=h*.27,r=h*(.047+ending*.048),glow=c.createRadialGradient(x,y,r*.2,x,y,r*4.5)
      glow.addColorStop(0,'#ffe5a17a');glow.addColorStop(.4,'#ffe4ab38');glow.addColorStop(1,'#ffe4ab00');c.fillStyle=glow;c.fillRect(x-r*5,y-r*5,r*10,r*10)
      for(let i=0;i<12;i++){
        const angle=i/12*Math.PI*2+t*.035;c.lineWidth=(3+ending*3)*h/850;c.strokeStyle='#ffe7a1b3';c.beginPath();c.moveTo(x+Math.cos(angle)*r*1.32,y+Math.sin(angle)*r*1.32);c.lineTo(x+Math.cos(angle)*r*(1.62+ending*.25),y+Math.sin(angle)*r*(1.62+ending*.25));c.stroke()
      }
      const sun=c.createRadialGradient(x-r*.35,y-r*.35,0,x,y,r);sun.addColorStop(0,'#fff7c5');sun.addColorStop(.65,'#ffdf80');sun.addColorStop(1,'#f3bd58');c.fillStyle=sun;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
      c.globalAlpha=warm*.22;const beam=c.createLinearGradient(w*.8,0,w*.25,h);beam.addColorStop(0,'#fff3c9a0');beam.addColorStop(1,'#fff3c900');c.fillStyle=beam
      for(let i=0;i<3;i++){c.beginPath();c.moveTo(x+i*30,0);c.lineTo(x+55+i*30,0);c.lineTo(w*(.17+i*.17),h);c.lineTo(w*(.06+i*.17),h);c.fill()}
      c.globalAlpha=warm
      const count=ending>.1?52:23
      for(let i=0;i<count;i++){
        const rand=randomFrom(181+i*97),x0=rand()*w,y0=(rand()*h-t*(9+rand()*10))%h,x1=x0+Math.sin(t*.5+i)*13,y1=(y0+h)%h,a=(.3+Math.sin(t*1.8+i)*.28)*warm
        c.strokeStyle=`rgba(255,249,204,${a})`;c.lineWidth=1;c.beginPath();const size=1.5+rand()*2;c.moveTo(x1-size,y1);c.lineTo(x1+size,y1);c.moveTo(x1,y1-size);c.lineTo(x1,y1+size);c.stroke()
        if(i%(ending>.15?5:8)===0){c.save();c.translate(x1,y1);c.rotate(t*.2+i);c.fillStyle=i%2?'#ffd6dba8':'#fff2bca0';for(let p=0;p<5;p++){c.rotate(Math.PI*2/5);c.beginPath();c.ellipse(0,-5,2.8,5,0,0,Math.PI*2);c.fill()}c.restore()}
      }
      c.restore()
    }
    if(cold>.01){
      c.save();c.globalAlpha=cold*.94;this.cloud(w*.22,h*.245,h*.16,1);this.cloud(w*.70,h*.21,h*.20,1);this.cloud(w*.96,h*.27,h*.13,1)
      c.strokeStyle='#c8dce390';c.lineWidth=1.1
      for(let i=0;i<85;i++){const rand=randomFrom(i*717+36),x=(rand()*w-t*25+w*5)%w,y=(rand()*h+t*(155+rand()*105))%h;if(y<h*.25)continue;c.beginPath();c.moveTo(x,y);c.lineTo(x-4,y+10+rand()*13);c.stroke()}
      // Brief local lightning, without a full-screen flash.
      const phase=(t+1.7)%5.8;if(phase<.16){c.strokeStyle='#eef1d9c9';c.lineWidth=1.6;c.beginPath();c.moveTo(w*.69,h*.24);c.lineTo(w*.67,h*.29);c.lineTo(w*.69,h*.29);c.lineTo(w*.66,h*.34);c.stroke()}
      c.restore()
    }
    if(this.markers)for(const hand of model.hands){
      const point={x:(hand.index.x+hand.thumb.x)*.5*h,y:(hand.index.y+hand.thumb.y)*.5*h},held=model.grips.has(hand.id)
      c.strokeStyle=held?'#fff4be':'#fffdf3c0';c.lineWidth=1.2;c.beginPath();c.arc(point.x,point.y,held?10:6,0,Math.PI*2);c.stroke()
      for(const tip of [hand.index,hand.thumb]){c.fillStyle='#fffdf3bd';c.beginPath();c.arc(tip.x*h,tip.y*h,2,0,Math.PI*2);c.fill()}
    }
  }
  dispose(){this.observer.disconnect();this.clearPlant();this.textures.forEach(t=>t.dispose());this.renderer.dispose();this.renderer.domElement.remove();this.softCanvas.remove()}
}
