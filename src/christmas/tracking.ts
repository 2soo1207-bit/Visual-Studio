import { screenPoint } from '../watertouch/tracking.ts'
import type { Landmark, TrackedHand } from '../watertouch/tracking.ts'

export type Vec = { x:number;y:number }
export type Hand = { id:number;points:Vec[];index:Vec;thumb:Vec;palm:Vec;span:number;pinch:number;open:boolean;fist:boolean;cupped:boolean;indexExtended:boolean;thumbsUp:boolean;peace:boolean;size:number }
export type Face = { nose:Vec;chin:Vec;top:Vec;mouth:Vec;left:Vec;right:Vec;eyeL:Vec;eyeR:Vec;width:number;height:number;roll:number }
export const distance=(a:Vec,b:Vec)=>Math.hypot(a.x-b.x,a.y-b.y)
export const clamp=(n:number,min=0,max=1)=>Math.max(min,Math.min(max,n))
const mix=(a:Vec,b:Vec,t:number)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t})

/** Physical screen coordinates, measured in screen heights, shared by hit testing and drawing. */
export class ChristmasTracker {
  private previous=new Map<number,Vec[]>()
  private wrists:{id:number;point:Vec}[]=[]
  private facePoints:Vec[]=[]
  private last=0
  reset(){this.previous.clear();this.wrists=[];this.facePoints=[];this.last=0}
  update(raw:TrackedHand[],face:Landmark[],videoAspect:number,aspect:number,mirror:boolean,time:number){
    const fresh=time-this.last<900,alpha=fresh?1-Math.exp(-clamp((time-this.last)/1000,.016,.2)*26):1
    const map=(p:Landmark)=>{const v=screenPoint(p,videoAspect,aspect,mirror);return{x:v.x*aspect,y:v.y}}
    const used=new Set<number>(),wrists:{id:number;point:Vec}[]=[],hands:Hand[]=[]
    const labels=raw.every(h=>h.label==='Left'||h.label==='Right')&&new Set(raw.map(h=>h.label)).size===raw.length
    for(const hand of raw.slice(0,2)){
      if(hand.points.length<21)continue
      const wrist=map(hand.points[0]!)
      const nearest=this.wrists.filter(w=>!used.has(w.id)).sort((a,b)=>distance(a.point,wrist)-distance(b.point,wrist))[0]
      const id=labels?(hand.label==='Left'?0:1):nearest&&distance(nearest.point,wrist)<.35?nearest.id:([0,1].find(i=>!used.has(i))??0)
      used.add(id);const old=fresh?this.previous.get(id):undefined
      const points=hand.points.map((p,i)=>old?.[i]?mix(old[i]!,map(p),alpha):map(p))
      this.previous.set(id,points);wrists.push({id,point:wrist})
      const at=(n:number)=>points[n]!,span=Math.max(.025,distance(at(0),at(9)))
      // Compare each tip with its knuckle relative to the wrist; works with rotated hands.
      const fingers=[8,12,16,20].map(n=>distance(at(n),at(0))>distance(at(n-2),at(0))*1.16&&distance(at(n),at(n-3))>span*.48)
      const count=fingers.filter(Boolean).length
      const palm=mix(at(0),at(9),.65),pinch=distance(at(4),at(8))/span
      const a={x:at(6).x-at(5).x,y:at(6).y-at(5).y},b={x:at(8).x-at(6).x,y:at(8).y-at(6).y}
      const straight=(a.x*b.x+a.y*b.y)/Math.max(.00001,Math.hypot(a.x,a.y)*Math.hypot(b.x,b.y))>.65
      // Depth also catches an extended index pointing toward the lens, whose
      // projected joints can overlap and otherwise resemble a curled finger.
      const delta=(from:number,to:number)=>{const u=hand.points[from]!,v=hand.points[to]!;return{x:v.x-u.x,y:(v.y-u.y)/videoAspect,z:(v.z??0)-(u.z??0)}}
      const length=(v:{x:number;y:number;z:number})=>Math.hypot(v.x,v.y,v.z)
      const u=delta(5,6),v=delta(6,8),spatialStraight=(u.x*v.x+u.y*v.y+u.z*v.z)/Math.max(.00001,length(u)*length(v))>.65
      const depthExtended=spatialStraight&&length(delta(0,8))>length(delta(0,6))*1.04&&length(delta(5,8))>length(u)*1.6
      const indexExtended=fingers[0]||depthExtended||(straight&&distance(at(8),at(0))>distance(at(6),at(0))*1.04&&distance(at(8),palm)>span*.62)
      const thumbA={x:at(3).x-at(2).x,y:at(3).y-at(2).y},thumbB={x:at(4).x-at(3).x,y:at(4).y-at(3).y}
      const thumbStraight=(thumbA.x*thumbB.x+thumbA.y*thumbB.y)/Math.max(.00001,Math.hypot(thumbA.x,thumbA.y)*Math.hypot(thumbB.x,thumbB.y))>.6
      const thumbsUp=count===0&&!indexExtended&&thumbStraight&&at(4).y<at(3).y-span*.18&&at(4).y<at(5).y-span*.35&&distance(at(4),palm)>span*.85&&(at(2).y-at(4).y)>Math.abs(at(2).x-at(4).x)*.6
      const peace=indexExtended&&fingers[1]&&!fingers[2]&&!fingers[3]&&distance(at(8),at(12))>span*.18
      const curled=[8,12,16,20].reduce((sum,n)=>sum+distance(at(n),palm),0)/4/span
      const cupped=!indexExtended&&!thumbsUp&&!peace&&count<=1&&curled<1.15&&pinch>.2&&pinch<1.7
      hands.push({id,points,index:at(8),thumb:at(4),palm,span,pinch,open:count===4,fist:count===0,cupped,indexExtended,thumbsUp,peace,size:(distance(at(0),at(9))+distance(at(5),at(17)))*.5})
    }
    this.wrists=wrists;for(const id of this.previous.keys())if(!used.has(id))this.previous.delete(id)
    let anchor:Face|undefined
    if(face.length>=468){
      this.facePoints=face.map((p,i)=>fresh&&this.facePoints[i]?mix(this.facePoints[i]!,map(p),alpha):map(p))
      const at=(n:number)=>this.facePoints[n]!,eyeA=face.length>=478?at(468):mix(at(33),at(133),.5),eyeB=face.length>=478?at(473):mix(at(362),at(263),.5)
      const [eyeL,eyeR]=eyeA.x<eyeB.x?[eyeA,eyeB]:[eyeB,eyeA]
      const sideA=at(234),sideB=at(454),[left,right]=sideA.x<sideB.x?[sideA,sideB]:[sideB,sideA]
      anchor={nose:at(4),chin:at(152),top:at(10),mouth:mix(at(13),at(14),.5),left,right,eyeL,eyeR,width:distance(left,right),height:distance(at(10),at(152)),roll:Math.atan2(eyeR.y-eyeL.y,eyeR.x-eyeL.x)}
    }else this.facePoints=[]
    this.last=time;return{hands,face:anchor}
  }
}

/** Coherent, closed circles only. A back-and-forth wave cannot trigger accessories. */
export class CircleGesture {
  private trail:{x:number;y:number;t:number}[]=[]
  reset(){this.trail=[]}
  add(point:Vec,time:number):{center:Vec;radius:number}|undefined{
    const last=this.trail.at(-1)
    if(last&&(time-last.t>900||distance(point,last)>.25))this.reset()
    // Face/mask updates can repeat a hand sample. Keep enough time, rather than
    // letting those duplicate updates evict the beginning of a slow circle.
    else if(last&&time-last.t<55)return undefined
    this.trail.push({...point,t:time});this.trail=this.trail.filter(p=>time-p.t<6500).slice(-110)
    // Try suffixes as well: approaching a circle must not spoil its fit.
    for(let start=0;start<this.trail.length-7;start+=2){
      const p=this.trail.slice(start),xs=p.map(v=>v.x),ys=p.map(v=>v.y)
      const width=Math.max(...xs)-Math.min(...xs),height=Math.max(...ys)-Math.min(...ys)
      if(width<.035||height<.035||Math.min(width,height)/Math.max(width,height)<.47)continue
      const center={x:(Math.max(...xs)+Math.min(...xs))/2,y:(Math.max(...ys)+Math.min(...ys))/2},radius=(width+height)/4
      const lengths=p.map(v=>distance(v,center)),mean=lengths.reduce((a,b)=>a+b,0)/p.length
      if(Math.sqrt(lengths.reduce((a,b)=>a+(b-mean)**2,0)/p.length)/mean>.28)continue
      let angle=0,total=0
      for(let i=1;i<p.length;i++){const a=p[i-1]!,b=p[i]!,delta=Math.atan2(Math.sin(Math.atan2(b.y-center.y,b.x-center.x)-Math.atan2(a.y-center.y,a.x-center.x)),Math.cos(Math.atan2(b.y-center.y,b.x-center.x)-Math.atan2(a.y-center.y,a.x-center.x)));angle+=delta;total+=Math.abs(delta)}
      if(Math.abs(angle)>5.1&&Math.abs(angle)/Math.max(.01,total)>.8&&distance(p[0]!,p.at(-1)!)<radius*.9){this.reset();return{center,radius}}
    }
    return undefined
  }
}
