export type Vec = {x:number;y:number}
export type Mode = 'flower'|'leaf'
export type Hand = {id:number;index:Vec;thumb:Vec;pinch:number;tips:Vec[]}
export type Organ = {
  id:number;kind:Mode;base:Vec;angle:number;length:number;width:number;depth:number;seed:number;
  bend:Vec;velocity:Vec;removed:boolean;position:Vec;fallVelocity:Vec;spin:number;rotation:number;pitch:number;life:number
}
export type Grip = {hand:number;organ:number;start:Vec;point:Vec;t:number;pulled:number}
const distance=(a:Vec,b:Vec)=>Math.hypot(a.x-b.x,a.y-b.y)
export function randomFrom(seed:number){let v=seed>>>0;return()=>{v=(Math.imul(v,1664525)+1013904223)>>>0;return v/4294967296}}

/** All hit testing and hand coordinates use screen-height units, so portrait stays circular. */
export class BotanicalSimulation {
  mode:Mode='flower'
  aspect=1
  organs:Organ[]=[]
  grips=new Map<number,Grip>()
  hands:Hand[]=[]
  hover=new Set<number>()
  happy=true
  weather=1
  ending=false
  celebration=0
  time=0
  removed=0
  private pinched=new Set<number>()
  private lastInput=0
  private random:()=>number
  private previousCounts:Partial<Record<Mode,number>>={}
  constructor(random:()=>number=Math.random){this.random=random;this.reset('flower')}
  get remaining(){return this.organs.filter(o=>!o.removed).length}
  get layoutScale(){return this.mode==='flower'?.94:.64}
  /** Keep the face area clear; geometry and grip coordinates share this lower composition. */
  place(point:Vec):Vec{const cx=this.aspect*.5;return {x:cx+(point.x-cx)*this.layoutScale,y:point.y*this.layoutScale+(this.mode==='flower'?.275:.36)}}
  get center():Vec{return this.place({x:this.aspect*.5,y:.43})}
  resize(aspect:number){const shift=(aspect-this.aspect)*.5;this.aspect=aspect;for(const o of this.organs){o.base.x+=shift;o.position.x+=shift}this.release()}
  reset(mode:Mode=this.mode){
    this.mode=mode;this.release();this.organs=[];this.happy=true;this.weather=1;this.ending=false;this.celebration=0;this.removed=0
    const minimum=mode==='flower'?11:7,range=mode==='flower'?9:7
    let count=minimum+Math.floor(this.random()*range)
    if(count===this.previousCounts[mode])count=minimum+(count-minimum+1+Math.floor(this.random()*(range-1)))%range
    this.previousCounts[mode]=count
    const scale=Math.min(1,this.aspect/.57),cx=this.aspect*.5
    for(let i=0;i<count;i++){
      let base:Vec,angle:number,length:number,width:number,depth:number
      if(mode==='flower'){
        angle=-Math.PI/2+i/count*Math.PI*2+(this.random()-.5)*.045
        base={x:cx+Math.cos(angle)*.026*scale,y:.43+Math.sin(angle)*.026*scale}
        length=(.121+this.random()*.029)*scale;width=(.021+this.random()*.009)*scale;depth=.006+(i%2)*.009+this.random()*.004
      }else{
        const y=.715-i/(count-1)*.405,side=i%2===0?-1:1
        base={x:cx+Math.sin((y-.3)*4)*.012*scale,y}
        angle=side<0?-Math.PI+.32+this.random()*.35:-.32-this.random()*.35
        length=(.105+this.random()*.055)*(1-i/count*.22)*scale;width=(.033+this.random()*.012)*(1-i/count*.16)*scale;depth=.008+(i%2)*.012
      }
      base=this.place(base);length*=this.layoutScale;width*=this.layoutScale;depth*=this.layoutScale
      this.organs.push({id:i,kind:mode,base,angle,length,width,depth,seed:Math.floor(this.random()*100000)+1,bend:{x:0,y:0},velocity:{x:0,y:0},removed:false,position:{...base},fallVelocity:{x:0,y:0},spin:0,rotation:0,pitch:0,life:1})
    }
  }
  release(){this.grips.clear();this.pinched.clear();this.hands=[];this.hover.clear();this.lastInput=0}
  point(organ:Organ,t:number,across=0):Vec{
    const width=organ.width*Math.pow(Math.sin(Math.PI*t),organ.kind==='flower'?.55:.8),bend=Math.pow(t,1.7)
    return {x:organ.base.x+Math.cos(organ.angle)*organ.length*t-Math.sin(organ.angle)*width*across+organ.bend.x*bend,y:organ.base.y+Math.sin(organ.angle)*organ.length*t+Math.cos(organ.angle)*width*across+organ.bend.y*bend}
  }
  hit(point:Vec):{organ:Organ;t:number}|undefined{
    let best:{organ:Organ;t:number;score:number}|undefined
    for(const organ of this.organs){
      if(organ.removed||[...this.grips.values()].some(g=>g.organ===organ.id))continue
      for(let t=.28;t<1;t+=.09){
        const p=this.point(organ,t),reach=organ.width*Math.pow(Math.sin(Math.PI*t),.65)+.012,d=distance(point,p)
        if(d<reach){const score=d/reach-organ.depth*2;if(!best||score<best.score)best={organ,t,score}}
      }
    }
    return best
  }
  input(hands:Hand[],now:number){
    if(this.lastInput&&now-this.lastInput>700)this.release()
    this.lastInput=now;this.hands=hands;this.hover.clear();const seen=new Set(hands.map(h=>h.id))
    for(const id of this.pinched)if(!seen.has(id)){this.pinched.delete(id);this.grips.delete(id)}
    for(const hand of hands){
      const point={x:(hand.index.x+hand.thumb.x)*.5,y:(hand.index.y+hand.thumb.y)*.5},was=this.pinched.has(hand.id),closed=hand.pinch<(was?.6:.4)
      if(!closed){this.pinched.delete(hand.id);this.grips.delete(hand.id);const hit=this.hit(hand.index);if(hit)this.hover.add(hit.organ.id);continue}
      this.pinched.add(hand.id)
      if(!was){const hit=this.hit(point);if(hit)this.grips.set(hand.id,{hand:hand.id,organ:hit.organ.id,start:{...point},point:{...point},t:hit.t,pulled:0})}
      const grip=this.grips.get(hand.id);if(grip)grip.point=point
    }
  }
  /** Pointer dragging shares the exact same grip and plucking rules as hand pinches. */
  pointerDown(id:number,point:Vec){const hit=this.hit(point);if(hit)this.grips.set(id,{hand:id,organ:hit.organ.id,start:{...point},point:{...point},t:hit.t,pulled:0})}
  pointerMove(id:number,point:Vec){const grip=this.grips.get(id);if(grip)grip.point=point}
  pointerUp(id:number){this.grips.delete(id)}
  step(dt:number,now:number){
    const elapsed=Math.max(0,Math.min(.25,dt))
    if(this.lastInput&&now-this.lastInput>750){for(const id of this.pinched)this.grips.delete(id);this.pinched.clear();this.hands=[];this.hover.clear();this.lastInput=0}
    // Small spring steps retain stability while weather and falling motion follow real time.
    const steps=Math.max(1,Math.ceil(elapsed/.025))
    for(let i=0;i<steps;i++){this.time+=elapsed/steps;this.integrate(elapsed/steps)}
    this.weather+=((this.happy?1:0)-this.weather)*(1-Math.exp(-elapsed*2.5))
    this.celebration+=((this.ending?1:0)-this.celebration)*(1-Math.exp(-elapsed*1.6))
  }
  private integrate(dt:number){
    for(const organ of this.organs){
      if(organ.removed){
        organ.fallVelocity.x+=(Math.sin(this.time*1.6+organ.seed)*.026+.012)*dt;organ.fallVelocity.y+=dt*.065
        organ.fallVelocity.x*=Math.exp(-dt*.3);organ.fallVelocity.y*=Math.exp(-dt*.2)
        organ.position.x+=organ.fallVelocity.x*dt;organ.position.y+=organ.fallVelocity.y*dt;organ.rotation+=organ.spin*dt;organ.pitch+=dt*.62
        organ.bend.x*=Math.exp(-dt*2);organ.bend.y*=Math.exp(-dt*2);organ.life=Math.max(0,organ.life-dt*.115);continue
      }
      const grip=[...this.grips.values()].find(g=>g.organ===organ.id)
      const target=grip?{x:(grip.point.x-grip.start.x)/Math.max(.25,grip.t**1.7),y:(grip.point.y-grip.start.y)/Math.max(.25,grip.t**1.7)}:{x:0,y:0}
      // Plant tissue bends readily sideways but barely stretches along its midrib.
      const c=Math.cos(organ.angle),s=Math.sin(organ.angle),along=Math.max(-organ.length*.25,Math.min(organ.length*.32,target.x*c+target.y*s)),side=Math.max(-organ.length*.9,Math.min(organ.length*.9,-target.x*s+target.y*c))
      target.x=along*c-side*s;target.y=along*s+side*c
      organ.velocity.x+=(target.x-organ.bend.x)*dt*175;organ.velocity.y+=(target.y-organ.bend.y)*dt*175
      organ.velocity.x*=Math.exp(-dt*13);organ.velocity.y*=Math.exp(-dt*13)
      organ.bend.x+=organ.velocity.x*dt;organ.bend.y+=organ.velocity.y*dt
      if(grip){
        const pull=distance(grip.point,grip.start),threshold=.045+organ.length*.23
        grip.pulled=pull>threshold?grip.pulled+dt:0
        if(grip.pulled>.085)this.detach(organ,grip)
      }
    }
  }
  private detach(organ:Organ,grip:Grip){
    const dx=grip.point.x-grip.start.x,dy=grip.point.y-grip.start.y
    organ.removed=true;organ.position={x:organ.base.x+dx*.3,y:organ.base.y+dy*.3};organ.bend.x*=.7;organ.bend.y*=.7;organ.fallVelocity={x:dx*.9+(this.random()-.5)*.045,y:dy*.55-.045};organ.spin=(this.random()-.5)*2.8;organ.pitch=0;organ.life=1
    this.grips.delete(grip.hand);this.removed++;this.ending=this.remaining===0
    this.happy=this.ending?true:!this.happy
  }
}
