export type Vec = { x:number; y:number }
export type CottonHand = { id:number; index:Vec; thumb:Vec; pinch:number; tips:Vec[] }
export type Fiber = { seed:number; color:number; age:number }
export type Flake = Vec & { vx:number; vy:number; spin:number; angle:number; size:number; life:number; color:number; seed:number }
export type Grab = { id:number; start:Vec; point:Vec; local:Vec }
type Orbit = { points:(Vec & { time:number })[]; rewarded:number }
const distance=(a:Vec,b:Vec)=>Math.hypot(a.x-b.x,a.y-b.y)
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n))
export function seeded(seed:number){let value=seed>>>0;return()=>{value=(Math.imul(value,1664525)+1013904223)>>>0;return value/4294967296}}

/** Measure a coherent orbit about the stick, rather than accepting back-and-forth waving. */
function orbitTurn(points:(Vec & {time:number})[],center:Vec){
  if(points.length<9)return 0
  let turn=0,total=0,radius=0,min=Infinity,max=0
  for(let i=0;i<points.length;i++){
    const p=points[i]!,r=distance(p,center);radius+=r;min=Math.min(min,r);max=Math.max(max,r)
    if(i){const old=points[i-1]!,a=Math.atan2(p.y-center.y,p.x-center.x)-Math.atan2(old.y-center.y,old.x-center.x),d=Math.atan2(Math.sin(a),Math.cos(a));if(Math.abs(d)>1.2)return 0;turn+=d;total+=Math.abs(d)}
  }
  radius/=points.length
  if(min<.035||max>.36||max>min*2.6||Math.abs(turn)<5.4||Math.abs(turn)/Math.max(.001,total)<.86)return 0
  const mean=points.reduce((sum,p)=>({x:sum.x+p.x/points.length,y:sum.y+p.y/points.length}),{x:0,y:0})
  if(distance(mean,center)>radius*.47)return 0
  return Math.abs(turn)
}

export class CottonSimulation {
  aspect=1
  center:Vec={x:.5,y:.46}
  velocity:Vec={x:0,y:0}
  rotation=0
  turns=0
  fullness=0
  color=0
  finished=false
  stretching=1
  tears=0
  fibers:Fiber[]=[]
  flakes:Flake[]=[]
  grabs=new Map<number,Grab>()
  hands:CottonHand[]=[]
  trails=new Map<number,Vec[]>()
  winding=new Set<number>()
  private paths=new Map<number,Orbit>()
  private pinched=new Set<number>()
  private blocked=new Set<number>()
  private pairDistance=0
  private tearTime=0
  private serial=1
  private lastInput=0
  private time=0
  get anchor():Vec{return {x:this.aspect*.5,y:.46}}
  get radius():Vec{const size=Math.sqrt(this.fullness);return {x:(.021+size*.15)*Math.min(1,this.aspect/.65),y:.025+size*.185}}
  resize(aspect:number){const shift=(aspect-this.aspect)*.5;this.aspect=aspect;this.center.x+=shift;this.release()}
  reset(color=this.color){this.color=color;this.center=this.anchor;this.velocity={x:0,y:0};this.rotation=0;this.turns=0;this.fullness=0;this.finished=false;this.fibers=[];this.flakes=[];this.tears=0;this.release()}
  release(){this.paths.clear();this.pinched.clear();this.blocked.clear();this.grabs.clear();this.trails.clear();this.winding.clear();this.hands=[];this.pairDistance=0;this.tearTime=0;this.stretching=1;this.lastInput=0}
  finish(){if(this.fullness>.015){this.finished=true;this.paths.clear();this.winding.clear()}}
  input(hands:CottonHand[],now:number){
    if(this.lastInput&&now-this.lastInput>650)this.release()
    this.lastInput=now;this.hands=hands;this.winding.clear()
    const seen=new Set(hands.map(h=>h.id))
    for(const id of this.pinched)if(!seen.has(id)){this.pinched.delete(id);this.blocked.delete(id)}
    for(const id of this.grabs.keys())if(!seen.has(id)){this.grabs.delete(id);this.pinched.delete(id)}
    for(const id of this.paths.keys())if(!seen.has(id)){this.paths.delete(id);this.trails.delete(id)}
    for(const hand of hands){
      const was=this.pinched.has(hand.id),pinch=hand.pinch<(was?.58:.38),point={x:(hand.index.x+hand.thumb.x)*.5,y:(hand.index.y+hand.thumb.y)*.5}
      if(pinch)this.pinched.add(hand.id)
      else{this.pinched.delete(hand.id);this.blocked.delete(hand.id);this.grabs.delete(hand.id)}
      if(pinch){
        this.paths.delete(hand.id);this.trails.delete(hand.id)
        let grab=this.grabs.get(hand.id)
        if(!grab&&!this.blocked.has(hand.id)&&this.fullness>.015){
          const r=this.radius,local={x:point.x-this.center.x,y:point.y-this.center.y}
          if(Math.hypot(local.x/(r.x+.025),local.y/(r.y+.025))<1.3){grab={id:hand.id,start:{...point},point:{...point},local};this.grabs.set(hand.id,grab)}
        }
        if(grab)grab.point=point
        continue
      }
      if(this.finished||this.grabs.size)continue
      const index=hand.index
      if(index.x<0||index.x>this.aspect||index.y<.12||index.y>.84){this.paths.delete(hand.id);continue}
      const trail=this.trails.get(hand.id)??[];trail.push({...index});if(trail.length>18)trail.shift();this.trails.set(hand.id,trail)
      let orbit=this.paths.get(hand.id)??{points:[],rewarded:0}
      const last=orbit.points.at(-1)
      if(last&&(now-last.time>650||distance(last,index)>.24))orbit={points:[],rewarded:0}
      if(last&&distance(last,index)<.002)continue
      orbit.points.push({...index,time:now})
      if(orbit.points.length>150||now-orbit.points[0]!.time>6500){orbit={points:orbit.points.slice(-1),rewarded:0}}
      this.paths.set(hand.id,orbit)
      let turn=orbitTurn(orbit.points,this.anchor)
      // Discard the approach to the stick once a clean circular suffix is present.
      // Otherwise an initial straight reach can delay the first wound layer for seconds.
      if(!turn&&!orbit.rewarded)for(const portion of [.8,.6,.45]){
        const suffix=orbit.points.slice(-Math.max(9,Math.round(orbit.points.length*portion)))
        const candidate=orbitTurn(suffix,this.anchor)
        if(candidate){orbit.points=suffix;turn=candidate;break}
      }
      if(turn>orbit.rewarded){
        const delta=turn-orbit.rewarded,elapsed=Math.max(.25,(now-orbit.points[0]!.time)/1000),speed=turn/elapsed
        this.deposit(delta/(Math.PI*2),speed);orbit.rewarded=turn;this.winding.add(hand.id)
      }
    }
    const pair=[...this.grabs.values()]
    if(pair.length===2){
      if(!this.pairDistance){
        // Two contacts on the same side can move the candy, but cannot tear it.
        if(pair[0]!.local.x*pair[1]!.local.x<0&&distance(pair[0]!.start,pair[1]!.start)>this.radius.x*.65)this.pairDistance=distance(pair[0]!.start,pair[1]!.start)
      }
      this.stretching=this.pairDistance?Math.max(1,distance(pair[0]!.point,pair[1]!.point)/this.pairDistance):1
    }else{this.pairDistance=0;this.stretching=1;this.tearTime=0}
  }
  private deposit(turns:number,speed:number){
    this.turns+=turns
    this.fullness=Math.min(1,this.fullness+turns*(.26+Math.min(8,speed)*.018))
    const amount=Math.round(turns*(285+Math.min(8,speed)*16))
    for(let i=0;i<amount;i++)this.fibers.push({seed:this.serial++,color:this.color,age:0})
    if(this.fibers.length>1500)this.fibers.splice(0,this.fibers.length-1500)
  }
  deform(local:Vec):Vec{
    const c=Math.cos(this.rotation),s=Math.sin(this.rotation),base={x:this.center.x+local.x*c-local.y*s,y:this.center.y+local.x*s+local.y*c}
    for(const grab of this.grabs.values()){
      const weight=Math.exp(-(((local.x-grab.local.x)/Math.max(.025,this.radius.x*.85))**2+((local.y-grab.local.y)/Math.max(.04,this.radius.y*1.3))**2))*.87
      base.x+=(grab.point.x-this.center.x-grab.local.x)*weight;base.y+=(grab.point.y-this.center.y-grab.local.y)*weight
    }
    return base
  }
  step(dt:number,now:number){
    dt=clamp(dt,0,.05);this.time+=dt
    if(this.lastInput&&now-this.lastInput>700)this.release()
    const pair=[...this.grabs.values()],anchor=this.anchor,target={...anchor}
    if(pair.length){for(const grab of pair){target.x+=(grab.point.x-grab.start.x)/pair.length*.7;target.y+=(grab.point.y-grab.start.y)/pair.length*.7}}
    target.x=clamp(target.x,anchor.x-.27,anchor.x+.27);target.y=clamp(target.y,.23,.69)
    this.velocity.x+=(target.x-this.center.x)*dt*65;this.velocity.y+=(target.y-this.center.y)*dt*65
    this.velocity.x*=Math.exp(-dt*8);this.velocity.y*=Math.exp(-dt*8)
    this.center.x+=this.velocity.x*dt;this.center.y+=this.velocity.y*dt
    const angle=clamp(-this.velocity.x*.45+(this.center.x-anchor.x)*.5,-.22,.22)+Math.sin(this.time*1.7)*.008*this.fullness
    this.rotation+=(angle-this.rotation)*(1-Math.exp(-dt*7))
    for(const fiber of this.fibers)fiber.age=Math.min(1,fiber.age+dt*2.5)
    if(pair.length===2&&this.stretching>2.5){this.tearTime+=dt;if(this.tearTime>.12)this.tear()}
    else this.tearTime=0
    for(const flake of this.flakes){flake.life-=dt;flake.x+=flake.vx*dt;flake.y+=flake.vy*dt;flake.vx+=Math.sin(this.time*2+flake.seed)*dt*.008;flake.vy-=dt*.009;flake.vx*=Math.exp(-dt*.4);flake.angle+=flake.spin*dt}
    this.flakes=this.flakes.filter(f=>f.life>0)
  }
  private tear(){
    const grabs=[...this.grabs.values()];if(grabs.length!==2)return
    const a=grabs[0]!.point,b=grabs[1]!.point
    for(let i=0;i<22;i++){
      const rand=seeded(this.serial++),t=rand(),point={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t}
      this.flakes.push({...point,vx:(t-.5)*.22+(rand()-.5)*.08,vy:-.018-rand()*.065,spin:(rand()-.5)*2,angle:rand()*6.28,size:.008+rand()*.023,life:3+rand()*2.5,color:this.color,seed:this.serial})
    }
    this.fullness*=.58;this.fibers=this.fibers.filter((_,i)=>i%3===0);this.tears++
    for(const grab of grabs)this.blocked.add(grab.id)
    this.grabs.clear();this.paths.clear();this.pairDistance=0;this.stretching=1;this.tearTime=0
  }
}
