export const FINGERTIPS = [4, 8, 12, 16, 20] as const
export type Landmark = { x: number; y: number; z: number }
export type TrackedHand = { label: string; points: Landmark[] }
export type Tip = { id: number; x: number; y: number }
export type Stroke = { x: number; y: number; px: number; py: number; force: number }
export function coverScale(videoAspect: number, screenAspect: number) {
  return { x: Math.min(1, screenAspect / videoAspect), y: Math.min(1, videoAspect / screenAspect) }
}
export function screenPoint(point: Pick<Landmark, 'x'|'y'>, videoAspect: number, screenAspect: number, mirror: boolean) {
  const scale = coverScale(videoAspect, screenAspect)
  const x = (point.x - .5) / scale.x + .5
  return { x: mirror ? 1-x : x, y: (point.y-.5)/scale.y+.5 }
}
/** Match wrists rather than array order: MediaPipe may reorder two hands between frames. */
export class FingertipTracker {
  private previous = new Map<number, Tip>()
  private wrists: { id: number; x: number; y: number }[] = []
  private lastTime = 0
  reset() { this.previous.clear(); this.wrists=[]; this.lastTime=0 }
  update(hands: TrackedHand[], videoAspect: number, screenAspect: number, mirror: boolean, now: number) {
    const dt = Math.min(.12,Math.max(.016,(now-this.lastTime)/1000)),fresh=now-this.lastTime<220
    const unmatched=[...this.wrists],used=new Set<number>(),tips:Tip[]=[],strokes:Stroke[]=[],wrists:{id:number;x:number;y:number}[]=[]
    for (const hand of hands.slice(0,2)) {
      const wrist=hand.points[0];if(!wrist)continue
      let nearest=unmatched.reduce<typeof unmatched[number]|undefined>((best,p)=>!best||Math.hypot(p.x-wrist.x,p.y-wrist.y)<Math.hypot(best.x-wrist.x,best.y-wrist.y)?p:best,undefined)
      if(nearest&&Math.hypot(nearest.x-wrist.x,nearest.y-wrist.y)>.35)nearest=undefined
      let id=nearest?.id??[0,1].find(value=>!used.has(value)&&!unmatched.some(w=>w.id===value))??[0,1].find(value=>!used.has(value))!
      if(used.has(id))id=id===0?1:0
      used.add(id);const index=unmatched.findIndex(p=>p.id===id);if(index>=0)unmatched.splice(index,1)
      wrists.push({id,x:wrist.x,y:wrist.y})
      FINGERTIPS.forEach((landmark,index)=>{
        const point=hand.points[landmark];if(!point)return
        const raw=screenPoint(point,videoAspect,screenAspect,mirror),key=id*5+index,old=fresh?this.previous.get(key):undefined
        const alpha=1-Math.exp(-dt*32),x=old?old.x+(raw.x-old.x)*alpha:raw.x,y=old?old.y+(raw.y-old.y)*alpha:raw.y
        const tip={id:key,x,y};tips.push(tip)
        if(x<0||x>1||y<0||y>1)return
        const distance=old?Math.hypot(x-old.x,y-old.y):0
        // Never draw a connecting line after an occlusion or a new hand appears.
        const continuous=old&&distance<.22
        strokes.push({x,y,px:continuous?old.x:x,py:continuous?old.y:y,force:old?Math.min(.7,.025+distance/dt*.16):.55})
      })
    }
    this.previous=new Map(tips.map(t=>[t.id,t]));this.wrists=wrists;this.lastTime=now
    return { tips,strokes }
  }
}
