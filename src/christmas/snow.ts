import { clamp } from './tracking.ts'
import { coverScale } from '../watertouch/tracking.ts'
import type { Vec } from './tracking.ts'
export class PersonMask {
  data:Float32Array=new Float32Array(0);width=0;height=0;aspect=1;videoAspect=16/9;mirror=true;time=0;version=0
  set(data:Float32Array,width:number,height:number,time:number){
    if(this.width===width&&this.height===height&&time-this.time<350){for(let i=0;i<data.length;i++)data[i]=this.data[i]!*.25+data[i]!*.75}
    this.data=data;this.width=width;this.height=height;this.time=time;this.version++
  }
  clear(){this.data=new Float32Array(0);this.width=0;this.height=0;this.time=0;this.version++}
  sample(x:number,y:number){
    if(!this.width)return 0
    const scale=coverScale(this.videoAspect,this.aspect),u=.5+((this.mirror?1-x/this.aspect:x/this.aspect)-.5)*scale.x,v=.5+(y-.5)*scale.y
    if(u<0||u>1||v<0||v>1)return 0
    const fx=u*(this.width-1),fy=v*(this.height-1),ix=Math.floor(fx),iy=Math.floor(fy),tx=fx-ix,ty=fy-iy
    const at=(x:number,y:number)=>this.data[Math.min(this.height-1,y)*this.width+Math.min(this.width-1,x)]??0
    return(at(ix,iy)*(1-tx)+at(ix+1,iy)*tx)*(1-ty)+(at(ix,iy+1)*(1-tx)+at(ix+1,iy+1)*tx)*ty
  }
  normal(x:number,y:number):Vec{
    const d=.006,gx=this.sample(x+d,y)-this.sample(x-d,y),gy=this.sample(x,y+d)-this.sample(x,y-d),length=Math.hypot(gx,gy)
    return length>.015?{x:-gx/length,y:-gy/length}:{x:0,y:-1}
  }
}
export type Flake={x:number;y:number;vx:number;vy:number;radius:number;phase:number;rear:boolean;rest:boolean;age:number;normal:Vec;cooldown?:number}
/** Screen-space granular snow against a live human silhouette; gravity, surface friction and release. */
export class Snowfall {
  flakes:Flake[]=[];intensity=0;target=0;aspect=1;landings=0;private spawn=0
  mask:PersonMask;private random:()=>number
  constructor(mask=new PersonMask(),random=()=>Math.random()){this.mask=mask;this.random=random}
  reset(){this.flakes=[];this.intensity=0;this.target=0;this.spawn=0;this.landings=0}
  step(elapsed:number,now:number){
    const dt=clamp(elapsed,0,.25);this.intensity+=(this.target-this.intensity)*(1-Math.exp(-dt*2.2))
    this.spawn+=this.intensity*145*this.aspect*dt
    while(this.spawn>=1&&this.flakes.length<1600){this.spawn--;const r=this.random;this.flakes.push({x:r()*this.aspect,y:-.025,vx:(r()-.5)*.025,vy:.12+r()*.13,radius:.0015+r()*.0037,phase:r()*6.28,rear:r()<.33,rest:false,age:0,normal:{x:0,y:-1}})}
    this.spawn=Math.min(this.spawn,2)
    const steps=Math.max(1,Math.ceil(dt/.018)),h=dt/steps,maskFresh=now-this.mask.time<650
    for(let i=0;i<steps;i++)for(const f of this.flakes){
      f.age+=h;f.cooldown=Math.max(0,(f.cooldown??0)-h)
      if(f.rest){
        if(!maskFresh||this.mask.sample(f.x-f.normal.x*.008,f.y-f.normal.y*.008)<.28||f.age>5.5){f.rest=false;f.cooldown=.7;f.vx+=f.normal.x*.04;f.vy=.06;continue}
        const n=this.mask.normal(f.x,f.y),tx=-n.y,ty=n.x,slope=Math.abs(n.x),tangentSpeed=f.vx*tx+f.vy*ty
        const acceleration=.26*ty,friction=slope<.38&&f.age<2.2?.95:.22
        const speed=(tangentSpeed+acceleration*h)*Math.exp(-h*friction*12)
        f.vx=tx*speed;f.vy=ty*speed;f.x+=f.vx*h;f.y+=f.vy*h
        // Follow a moving contour by projecting along the local outward normal.
        const value=this.mask.sample(f.x,f.y)
        if(value>.4){f.x+=n.x*.003;f.y+=n.y*.003}else if(value<.12){f.x-=n.x*.0015;f.y-=n.y*.0015}
        f.normal=n;if(n.y>-.12||f.age>3.8&&slope>.2){f.rest=false;f.cooldown=.7;f.vy+=.035}
      }else{
        const px=f.x,py=f.y;f.vy=Math.min(.6,f.vy+.15*h);f.vx+=(Math.sin(now*.0005+f.phase)*.012-f.vx)*h*.5;f.x+=f.vx*h;f.y+=f.vy*h
        if(!f.rear&&!f.cooldown&&maskFresh&&this.mask.sample(px,py)<.43&&this.mask.sample(f.x,f.y)>=.43){
          let lo=0,hi=1;for(let b=0;b<6;b++){const mid=(lo+hi)/2;if(this.mask.sample(px+(f.x-px)*mid,py+(f.y-py)*mid)>=.43)hi=mid;else lo=mid}
          const x=px+(f.x-px)*lo,y=py+(f.y-py)*lo,n=this.mask.normal(x,y)
          if(n.y<-.16){f.x=x+n.x*f.radius;f.y=y+n.y*f.radius;f.normal=n;f.rest=true;f.age=0;f.vy=0;f.vx*=.2;this.landings++}
        }
      }
    }
    this.flakes=this.flakes.filter(f=>f.y<1.04&&f.x>-.05&&f.x<this.aspect+.05&&f.age<28)
  }
}
