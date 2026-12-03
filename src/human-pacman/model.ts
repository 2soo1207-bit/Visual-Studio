import { FACE_FRESH_MS,insideMouth } from './tracking.ts'
import type { MouthPose } from './tracking.ts'

export const ROUND_SECONDS=60
export const FOOD_POINTS={dot:10,cherry:30,jelly:50,ghost:-60} as const
export type FoodKind=keyof typeof FOOD_POINTS
export type Food={id:number;kind:FoodKind;x:number;y:number;r:number;vx:number;vy:number;phase:number;age:number;captured:boolean}
export type Pop={x:number;y:number;value:number;combo:number;bad:boolean;age:number;seed:number}
export class HumanPacmanGame {
  phase:'ready'|'playing'|'over'='ready';elapsed=0;score=0;combo=0;best=0;maxCombo=0;paused=true
  mouth:MouthPose|undefined;foods:Food[]=[];pops:Pop[]=[];aspect=4/3
  pending:{food:Food;age:number}|undefined
  private random:()=>number;private nextId=0;private previous=0;private hasClock=false;private suspended=false;private armed=false;private used=false;private lastGood=-Infinity;private nextGhost=6
  events:('bite'|'ghost'|'over')[]=[]
  constructor(random:()=>number=Math.random){this.random=random}
  get remaining(){return Math.max(0,ROUND_SECONDS-this.elapsed)}
  get speed(){return 1+this.elapsed/ROUND_SECONDS*1.35}
  get tracked(){return Boolean(this.mouth)}
  start(time:number){
    this.phase='playing';this.elapsed=0;this.score=0;this.combo=0;this.maxCombo=0;this.foods=[];this.pops=[];this.events=[];this.pending=undefined;this.armed=false;this.used=false;this.lastGood=-Infinity;this.nextGhost=6;this.previous=time;this.hasClock=true;this.paused=true
    for(let i=0;i<12;i++)this.spawn()
  }
  resize(aspect:number){if(!(aspect>0))return;const scale=aspect/this.aspect;this.aspect=aspect;for(const food of this.foods){food.x=Math.max(.04,Math.min(aspect-.04,food.x*scale));food.y=Math.max(.25,Math.min(.84,food.y))}this.loseFace()}
  observe(mouth:MouthPose|undefined,time:number){
    if(!mouth){this.loseFace();return}
    if(this.mouth&&time-this.mouth.time>FACE_FRESH_MS)this.loseFace()
    // Resolve the active clock before an input can award points, including a
    // closing observation arriving at the 60-second boundary.
    if(!this.paused&&this.phase==='playing'&&!this.suspended)this.step(time)
    if(this.paused){this.previous=time;this.hasClock=true}
    this.mouth=mouth
    if(this.phase!=='playing'||this.suspended)return
    // Reacquiring an already-open face cannot complete an old bite. A genuine
    // closed observation must arm each new open/close cycle after any pause.
    if(mouth.confirmedClosed){
      if(this.pending&&mouth.edge==='closed'&&!this.paused)this.finishBite()
      this.armed=true;this.used=false
    }
    this.paused=false
    this.tryCapture()
  }
  loseFace(){this.mouth=undefined;this.paused=true;this.armed=false;this.used=false;this.release()}
  suspend(value:boolean,time:number){this.suspended=value;this.previous=time;this.hasClock=true;if(value)this.loseFace()}
  private release(){if(this.pending){this.pending.food.captured=false;this.pending=undefined}}
  private tryCapture(){
    const mouth=this.mouth
    if(this.phase!=='playing'||this.paused||!mouth?.open||!this.armed||this.used||this.pending)return
    const candidate=this.foods.filter(food=>!food.captured&&insideMouth(food,mouth)).sort((a,b)=>Math.hypot(a.x-mouth.x,a.y-mouth.y)-Math.hypot(b.x-mouth.x,b.y-mouth.y))[0]
    if(candidate){candidate.captured=true;this.pending={food:candidate,age:0};this.used=true}
  }
  private finishBite(){
    const pending=this.pending,mouth=this.mouth;if(!pending||!mouth)return
    const food=pending.food,bad=food.kind==='ghost'
    let value:number
    if(bad){this.combo=0;value=FOOD_POINTS.ghost;this.events.push('ghost')}
    else{
      this.combo=this.elapsed-this.lastGood<=3?this.combo+1:1;this.lastGood=this.elapsed;this.maxCombo=Math.max(this.maxCombo,this.combo)
      value=Math.round(FOOD_POINTS[food.kind]*(1+Math.min(2,Math.floor((this.combo-1)/3)*.25)));this.events.push('bite')
    }
    this.score+=value;this.pops.push({x:mouth.x,y:mouth.y,value,combo:this.combo,bad,age:0,seed:this.random()*100})
    this.foods=this.foods.filter(item=>item!==food);this.pending=undefined
    if(!bad)this.spawn()
  }
  private spawn(kind?:FoodKind){
    const random=this.random,type=kind??(['dot','dot','cherry','jelly'] as const)[Math.floor(random()*4)]!
    const r=type==='dot'?.012:type==='ghost'?.030:.023
    const anchor=this.mouth??{x:this.aspect*.5,y:.53}
    const minX=Math.min(.055,this.aspect*.15),maxX=this.aspect-minX,top=.26,bottom=.84
    let x=0,y=0
    for(let attempt=0;attempt<20;attempt++){
      const angle=random()*Math.PI*2,distance=.10+random()*.22
      x=Math.max(minX,Math.min(maxX,anchor.x+Math.cos(angle)*distance));y=Math.max(top,Math.min(bottom,anchor.y+Math.sin(angle)*distance))
      if(this.foods.every(item=>Math.hypot(item.x-x,item.y-y)>item.r+r+.015))break
    }
    const direction=random()*Math.PI*2,velocity=.028+random()*.022
    this.foods.push({id:this.nextId++,kind:type,x,y,r,vx:Math.cos(direction)*velocity,vy:Math.sin(direction)*velocity,phase:random()*Math.PI*2,age:0,captured:false})
  }
  step(time:number){
    const delta=this.hasClock?Math.max(0,(time-this.previous)/1000):0;this.previous=time;this.hasClock=true
    if(this.mouth&&time-this.mouth.time>FACE_FRESH_MS)this.loseFace()
    if(this.phase!=='playing'||this.suspended||!this.mouth||this.paused)return
    this.elapsed=Math.min(ROUND_SECONDS,this.elapsed+delta)
    if(this.remaining<=0){this.phase='over';this.best=Math.max(this.best,this.score);this.release();this.events.push('over');return}
    if(this.elapsed-this.lastGood>3)this.combo=0
    const dt=Math.min(delta,.07),mouth=this.mouth
    for(const food of this.foods){
      food.age+=dt;if(food.captured)continue
      food.x+=food.vx*this.speed*dt;food.y+=food.vy*this.speed*dt+Math.sin(this.elapsed*1.4+food.phase)*.006*dt
      if(food.kind==='ghost'){const angle=Math.atan2(mouth.y-food.y,mouth.x-food.x);food.x+=Math.cos(angle)*.010*this.speed*dt;food.y+=Math.sin(angle)*.010*this.speed*dt}
      const left=Math.min(.045,this.aspect*.12),right=this.aspect-left
      if(food.x<left){food.x=left;food.vx=Math.abs(food.vx)}else if(food.x>right){food.x=right;food.vx=-Math.abs(food.vx)}
      if(food.y<.25){food.y=.25;food.vy=Math.abs(food.vy)}else if(food.y>.86){food.y=.86;food.vy=-Math.abs(food.vy)}
    }
    if(this.elapsed>=this.nextGhost){if(this.foods.filter(food=>food.kind==='ghost').length<2)this.spawn('ghost');this.nextGhost=this.elapsed+7+this.random()*3}
    this.tryCapture()
    if(this.pending){
      this.pending.age+=dt;const food=this.pending.food,blend=1-Math.exp(-dt*19)
      food.x+=(mouth.x-food.x)*blend;food.y+=(mouth.y-food.y)*blend
      // Remain unconfirmed for as long as the mouth stays open. No timeout or
      // automatic scoring substitutes for the user's actual closing gesture.
    }
    for(const pop of this.pops)pop.age+=dt
    this.pops=this.pops.filter(pop=>pop.age<.85)
    this.foods=this.foods.filter(food=>food.kind!=='ghost'||food.captured||food.age<12)
  }
}
