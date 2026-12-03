import { CottonHandTracker } from '../cotton-candy/hands.ts'
import type { TrackedHand } from '../watertouch/tracking.ts'
import type { Pinch } from './model.ts'

/** Palm-relative thresholds and hysteresis prevent a noisy pinch from letting go. */
export class RubberHands {
  private tracker=new CottonHandTracker();private closed=new Set<number>()
  reset(){this.tracker.reset();this.closed.clear()}
  update(hands:TrackedHand[],videoAspect:number,aspect:number,time:number):Pinch[]{
    const result=this.tracker.update(hands,videoAspect,aspect,true,time).map(hand=>{
      const closed=hand.pinch<(this.closed.has(hand.id)?.65:.38)
      if(closed)this.closed.add(hand.id);else this.closed.delete(hand.id)
      return{id:hand.id,closed,point:{x:(hand.index.x+hand.thumb.x)/2,y:(hand.index.y+hand.thumb.y)/2}}
    })
    for(const id of this.closed)if(!result.some(h=>h.id===id))this.closed.delete(id)
    return result
  }
}
