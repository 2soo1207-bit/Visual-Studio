import { FingertipTracker,screenPoint } from '../watertouch/tracking.ts'
import type { TrackedHand } from '../watertouch/tracking.ts'
import type { CottonHand } from './simulation.ts'

/** Share the tested landmark/mirroring math without changing the WaterTouch room. */
export class CottonHandTracker {
  private tracker=new FingertipTracker()
  private pinches=new Map<number,number>()
  reset(){this.tracker.reset();this.pinches.clear()}
  update(hands:TrackedHand[],videoAspect:number,aspect:number,mirror:boolean,now:number):CottonHand[]{
    const {tips}=this.tracker.update(hands,videoAspect,aspect,mirror,now),used=new Set<number>(),result:CottonHand[]=[]
    const uniqueLabels=hands.every(h=>h.label==='Left'||h.label==='Right')&&new Set(hands.map(h=>h.label)).size===hands.length
    for(const hand of hands){
      if(!hand.points[8]||!hand.points[4]||!hand.points[0]||!hand.points[9])continue
      const raw=screenPoint(hand.points[8],videoAspect,aspect,mirror)
      const candidate=tips.filter(t=>(t.id===1||t.id===6)&&!used.has(t.id)).sort((a,b)=>Math.hypot(a.x-raw.x,a.y-raw.y)-Math.hypot(b.x-raw.x,b.y-raw.y))[0]
      if(!candidate)continue
      const group=Math.floor(candidate.id/5),id=uniqueLabels?(hand.label==='Left'?0:1):group
      used.add(candidate.id);const thumb=tips.find(t=>t.id===group*5)!
      const physical=(p:{x:number;y:number})=>({x:p.x*aspect,y:p.y})
      const tipDistance=Math.hypot((hand.points[8].x-hand.points[4].x)*videoAspect,hand.points[8].y-hand.points[4].y)
      const palm=Math.max(.025,Math.hypot((hand.points[9].x-hand.points[0].x)*videoAspect,hand.points[9].y-hand.points[0].y))
      const ratio=tipDistance/palm,old=this.pinches.get(id),pinch=old===undefined?ratio:old+(ratio-old)*.7
      this.pinches.set(id,pinch)
      result.push({id,index:physical(candidate),thumb:physical(thumb),pinch,tips:tips.filter(t=>Math.floor(t.id/5)===group).map(physical)})
    }
    for(const id of this.pinches.keys())if(!result.some(h=>h.id===id))this.pinches.delete(id)
    return result
  }
}
