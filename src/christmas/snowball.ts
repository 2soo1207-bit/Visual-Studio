import { clamp,distance } from './tracking.ts'
import type { Hand,Vec } from './tracking.ts'

type Sample={point:Vec;size:number;time:number}
export type SnowGrip={id:number;point:Vec;size:number;held:boolean;armed:boolean;formedAt:number;lastSeen:number;samples:Sample[];releaseAt:number;push?:{time:number;vx:number;vy:number;depth:number}}
export type SnowFlight={start:Vec;target:Vec;radius:number;age:number;duration:number;seed:number}
export type LensSnow={point:Vec;radius:number;age:number;seed:number;rotation:number}
export type SnowDust={x:number;y:number;vx:number;vy:number;radius:number;age:number;life:number;seed:number}

/** Cup to hold; a fast forward push must finish with an open-hand release. */
export class SnowballField {
  grips=new Map<number,SnowGrip>();flights:SnowFlight[]=[];splats:LensSnow[]=[];dust:SnowDust[]=[]
  throws=0;hits=0;aspect=1;onImpact:()=>void=()=>{}
  private serial=0
  reset(){this.grips.clear();this.flights=[];this.splats=[];this.dust=[];this.throws=0;this.hits=0;this.serial=0}
  clearHands(){for(const grip of this.grips.values()){grip.held=false;grip.samples=[];grip.formedAt=0;grip.releaseAt=0;grip.push=undefined}}
  private clearGrip(grip:SnowGrip){grip.held=false;grip.formedAt=0;grip.releaseAt=0;grip.samples=[];grip.push=undefined}
  private samplePush(grip:SnowGrip,now:number){
    const sample:Sample={point:{...grip.point},size:grip.size,time:now},last=grip.samples.at(-1)
    if(last&&now-last.time<25)return
    grip.samples.push(sample);grip.samples=grip.samples.filter(s=>now-s.time<=420)
    const before=grip.samples.findLast(s=>now-s.time>=110)
    if(!before)return
    const dt=(now-before.time)/1000,ratio=sample.size/Math.max(.015,before.size)
    const scaleSpeed=Math.log(Math.max(1,ratio))/dt,planarSpeed=distance(sample.point,before.point)/dt
    const depth=(sample.size-before.size)/dt*3.5
    const positive=grip.samples.slice(1).filter((s,i)=>s.size>=grip.samples[i]!.size*.985).length
    if(ratio>=1.24&&sample.size-before.size>.013&&scaleSpeed>1.3&&Math.hypot(planarSpeed,depth)>.42&&positive>=Math.max(1,(grip.samples.length-1)*.7)){
      grip.push={time:now,vx:(sample.point.x-before.point.x)/dt,vy:(sample.point.y-before.point.y)/dt,depth}
    }
  }
  input(hands:Hand[],now:number){
    for(const hand of hands){
      let grip=this.grips.get(hand.id)
      if(!grip){grip={id:hand.id,point:{...hand.palm},size:hand.size??hand.span,held:false,armed:true,formedAt:0,lastSeen:now,samples:[],releaseAt:0};this.grips.set(hand.id,grip)}
      const seenGap=now-grip.lastSeen;grip.lastSeen=now;grip.point={...hand.palm};grip.size=hand.size??hand.span
      if(seenGap>500)this.clearGrip(grip)
      if(!grip.armed){if(hand.open)grip.armed=true;continue}
      const cupped=hand.cupped&&!hand.indexExtended
      if(cupped){
        if(!grip.formedAt)grip.formedAt=now
        if(now-grip.formedAt<170)continue
        if(!grip.held){grip.held=true;grip.samples=[];grip.push=undefined}
        grip.releaseAt=0;this.samplePush(grip,now)
      }else{
        // Hide the held ball as soon as the index unfolds, retaining only a short
        // release window so a naturally opening hand can complete the throw.
        if(grip.held){grip.held=false;grip.releaseAt=now}
        if(grip.releaseAt&&now-grip.releaseAt<=280){
          this.samplePush(grip,now)
          if(hand.open&&grip.push&&now-grip.push.time<=280){
            const {vx,vy,depth}=grip.push
            const target={x:clamp(grip.point.x+vx*.07,.06,Math.max(.07,this.aspect-.06)),y:clamp(grip.point.y+vy*.07,.1,.92)}
            this.flights.push({start:{...grip.point},target,radius:clamp(grip.size*.48,.02,.065),age:0,duration:clamp(.42-depth*.08,.22,.4),seed:++this.serial})
            this.throws++;this.clearGrip(grip);grip.armed=false;continue
          }
        }
        if(hand.open||!grip.releaseAt||now-grip.releaseAt>280)this.clearGrip(grip)
      }
    }
    for(const grip of this.grips.values())if(now-grip.lastSeen>450)this.clearGrip(grip)
  }
  step(elapsed:number,now:number){
    const dt=clamp(elapsed,0,.25)
    for(const grip of this.grips.values())if(now-grip.lastSeen>450)this.clearGrip(grip)
    for(const flight of this.flights){
      flight.age+=dt
      if(flight.age<flight.duration)continue
      const radius=clamp(flight.radius*4,.12,.23),seed=flight.seed
      this.splats.push({point:{...flight.target},radius,age:0,seed,rotation:Math.sin(seed*37)*.5});this.splats=this.splats.slice(-5)
      for(let i=0;i<52;i++){const a=i*2.39996+seed,speed=.12+(Math.sin(i*79.1+seed)*.5+.5)*.7;this.dust.push({x:flight.target.x,y:flight.target.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-.1,radius:.0015+(i%7)*.0008,age:0,life:.55+(i%9)*.08,seed:seed*100+i})}
      this.hits++;this.onImpact()
    }
    this.flights=this.flights.filter(f=>f.age<f.duration)
    for(const splat of this.splats){splat.age+=dt;if(splat.age>.8){splat.point.y+=dt*(.008+(splat.age-.8)*.0035)}}
    this.splats=this.splats.filter(s=>s.age<6.5)
    for(const p of this.dust){p.age+=dt;p.vy+=dt*.4;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=Math.exp(-dt*1.3)}
    this.dust=this.dust.filter(p=>p.age<p.life&&p.y<1.1).slice(-320)
  }
}
