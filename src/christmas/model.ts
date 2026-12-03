import { CircleGesture,clamp,distance } from './tracking.ts'
import { Snowfall } from './snow.ts'
import { SnowballField } from './snowball.ts'
import type { Hand,Face,Vec } from './tracking.ts'
export type MagicEvent='ho'|'magic'|'splat'
export class ChristmasMagic {
  hands:Hand[]=[];face:Face|undefined;aspect=1
  snow=new Snowfall();snowballs=new SnowballField()
  beard=0;hat=0;glasses=0;tree=false;ho=0;hoCount=0;time=0
  private circles=new Map<number,CircleGesture>();private previous=new Map<number,Vec>();private lastInput=0;private lastHo=-2000
  private thumbSince=new Map<number,number>();private thumbUsed=new Set<number>();private peaceSince=new Map<number,number>();private thumbAbsent=new Map<number,number>()
  private thumbAnchor=new Map<number,{point:Vec;size:number}>();private snowActionUntil=0
  onEvent:(event:MagicEvent)=>void=()=>{}
  constructor(){this.snowballs.onImpact=()=>this.onEvent('splat')}
  get santaComplete(){return this.hat===1&&this.glasses===1&&this.beard>=.08}
  reset(){
    this.hands=[];this.face=undefined;this.beard=0;this.hat=0;this.glasses=0;this.tree=false;this.ho=0;this.hoCount=0
    this.circles.clear();this.previous.clear();this.lastInput=0;this.lastHo=-2000;this.thumbSince.clear();this.thumbUsed.clear();this.peaceSince.clear();this.thumbAbsent.clear();this.thumbAnchor.clear();this.snowActionUntil=0;this.snow.reset();this.snow.mask.clear();this.snowballs.reset()
  }
  resize(aspect:number){this.aspect=aspect;this.snow.aspect=aspect;this.snow.mask.aspect=aspect;this.snowballs.aspect=aspect}
  clearInput(){this.hands=[];this.face=undefined;this.previous.clear();this.circles.clear();this.thumbSince.clear();this.thumbAnchor.clear();this.peaceSince.clear();this.snowballs.clearHands()}

  private handMagic(hands:Hand[],now:number){
    for(const hand of hands){
      if(hand.thumbsUp){
        this.thumbAbsent.delete(hand.id)
        if(now<this.snowActionUntil){
          // A cupped throwing hand can briefly look like a thumb. Consume this
          // pose until a visible release, so it cannot play a delayed HO either.
          this.thumbUsed.add(hand.id);this.thumbSince.delete(hand.id);this.thumbAnchor.delete(hand.id);this.peaceSince.delete(hand.id);continue
        }
        const anchor=this.thumbAnchor.get(hand.id)
        if(!anchor||distance(anchor.point,hand.palm)>.035||Math.abs(Math.log(Math.max(.015,hand.size)/Math.max(.015,anchor.size)))>.14){
          this.thumbSince.set(hand.id,now);this.thumbAnchor.set(hand.id,{point:{...hand.palm},size:hand.size})
        }
        if(!this.thumbUsed.has(hand.id)&&now-this.thumbSince.get(hand.id)!>=350){
          this.thumbUsed.add(hand.id)
          if(now-this.lastHo>1500){this.ho=1;this.hoCount++;this.lastHo=now;this.onEvent('ho')}
        }
      }else{
        this.thumbSince.delete(hand.id)
        this.thumbAnchor.delete(hand.id)
        if(!this.thumbAbsent.has(hand.id))this.thumbAbsent.set(hand.id,now)
        if(now-this.thumbAbsent.get(hand.id)!>=180)this.thumbUsed.delete(hand.id)
      }
      if(hand.peace){
        if(!this.peaceSince.has(hand.id))this.peaceSince.set(hand.id,now)
        if(!this.tree&&now-this.peaceSince.get(hand.id)!>=180){this.tree=true;this.onEvent('magic')}
      }else this.peaceSince.delete(hand.id)
    }
    // Occlusion must not re-arm a held thumb. A visible neutral hand does.
    for(const id of this.thumbSince.keys())if(!hands.some(h=>h.id===id)){this.thumbSince.delete(id);this.thumbAnchor.delete(id)}
    for(const id of this.peaceSince.keys())if(!hands.some(h=>h.id===id))this.peaceSince.delete(id)
  }

  input(hands:Hand[],face:Face|undefined,now:number){
    const fresh=now-this.lastInput<900
    this.lastInput=now;this.hands=hands;this.face=face
    for(const hand of hands){
      const grip=this.snowballs.grips.get(hand.id)
      if(grip?.held||grip?.releaseAt||grip?.push||(hand.cupped&&grip?.formedAt&&now-grip.formedAt>=170))this.snowActionUntil=now+900
    }
    this.snowballs.input(hands,now)
    const open=hands.filter(h=>h.open).length
    if(open)this.snow.target=Math.max(this.snow.target,open===2?2.15:.9)
    this.handMagic(hands,now)
    if(!face){this.previous.clear();this.circles.clear();return}
    const f=face,w=f.width,h=f.height
    {
      for(const hand of hands){
        if(hand.cupped||hand.thumbsUp||hand.peace){this.previous.delete(hand.id);this.circles.delete(hand.id);continue}
        const old=fresh?this.previous.get(hand.id):undefined,point=hand.index
        const chin=distance(point,f.chin)<Math.max(w*.7,.05)||distance(hand.palm,f.chin)<w*.6
        if(chin&&old){const moved=distance(point,old);if(moved>.0015&&moved<.13)this.beard=clamp(this.beard+moved/Math.max(.08,w)*.36)}
        let circle=this.circles.get(hand.id);if(!circle){circle=new CircleGesture();this.circles.set(hand.id,circle)}
        const gesture=circle.add(point,now)
        if(gesture){
          if(gesture.radius>w*.4&&gesture.radius<w*1.9&&gesture.center.y<f.top.y+h*.2&&gesture.center.y>f.top.y-h*1.3&&Math.abs(gesture.center.x-f.top.x)<w*.9){this.hat=1;this.onEvent('magic')}
          else if(gesture.radius>w*.08&&gesture.radius<w*.75&&Math.min(distance(gesture.center,f.eyeL),distance(gesture.center,f.eyeR))<w*.48){this.glasses=1;this.onEvent('magic')}
        }
        this.previous.set(hand.id,{...point})
      }
    }
    for(const id of this.previous.keys())if(!hands.some(hand=>hand.id===id)){this.previous.delete(id);this.circles.delete(id)}
  }
  step(dt:number,now:number){
    this.time=now
    if(now-this.lastInput>1100)this.clearInput()
    this.ho=Math.max(0,this.ho-dt*.7)
    this.snow.step(dt,now);this.snowballs.step(dt,now)
  }
}
