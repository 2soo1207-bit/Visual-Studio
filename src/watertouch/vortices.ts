import type { Tip } from './tracking.ts'

type Sample = { x: number; y: number; time: number }
export type Vortex = { hand: number; x: number; y: number; radius: number; strength: number; phase: number; angularSpeed: number }
type Circle = { x: number; y: number; radius: number; speed: number; direction: number }

/** Fit a circle in screen-height units, then require a consistent, nearly closed turn. */
function circleFromPath(points: Sample[]): Circle | undefined {
  if (points.length < 8) return
  const n = points.length, meanX = points.reduce((sum,p)=>sum+p.x,0)/n, meanY = points.reduce((sum,p)=>sum+p.y,0)/n
  let xx=0, yy=0, xy=0, xr=0, yr=0
  for(const point of points){
    const x=point.x-meanX, y=point.y-meanY, r=x*x+y*y
    xx+=x*x; yy+=y*y; xy+=x*y; xr+=x*r; yr+=y*r
  }
  const determinant=xx*yy-xy*xy
  if(determinant < 1e-10) return
  const x=meanX+(xr*yy-yr*xy)/(2*determinant), y=meanY+(yr*xx-xr*xy)/(2*determinant)
  const distances=points.map(p=>Math.hypot(p.x-x,p.y-y)),radius=distances.reduce((sum,r)=>sum+r,0)/n
  if(radius<.025 || radius>.38) return
  const error=distances.reduce((sum,r)=>sum+(r-radius)**2,0)/n
  if(Math.sqrt(error)/radius>.19 || Math.min(...distances)<radius*.48) return
  let turn=0, absoluteTurn=0, length=0
  for(let i=1;i<n;i++){
    const a=points[i-1]!,b=points[i]!
    const angle=Math.atan2(b.y-y,b.x-x)-Math.atan2(a.y-y,a.x-x)
    const delta=Math.atan2(Math.sin(angle),Math.cos(angle))
    // A sparse jump cannot establish a drawing direction.
    if(Math.abs(delta)>1.25) return
    turn+=delta; absoluteTurn+=Math.abs(delta); length+=Math.hypot(b.x-a.x,b.y-a.y)
  }
  const duration=(points[n-1]!.time-points[0]!.time)/1000
  if(duration<.18 || Math.abs(turn)<5.0 || Math.abs(turn)/Math.max(absoluteTurn,.001)<.85) return
  // Full turns plus a small overshoot are allowed without an exact final-point hit.
  if(Math.abs(turn)<Math.PI*2 && Math.hypot(points[n-1]!.x-points[0]!.x,points[n-1]!.y-points[0]!.y)>radius*1.25) return
  return {x,y,radius,speed:length/duration,direction:Math.sign(turn)}
}

export class VortexField {
  private paths=new Map<number,Sample[]>()
  private vortices=new Map<number,Vortex>()
  private aspect=1
  reset(){this.paths.clear();this.vortices.clear()}
  release(){this.paths.clear()}
  track(tips:Tip[],now:number,aspect:number){
    if(Math.abs(aspect-this.aspect)>.01){this.reset();this.aspect=aspect}
    const seen=new Set<number>()
    for(const tip of tips){
      // Tip IDs 1 and 6 are the index fingers of the two stable hand identities.
      if(tip.id!==1 && tip.id!==6) continue
      const hand=tip.id===1?0:1;seen.add(hand)
      if(tip.x<0||tip.x>1||tip.y<0||tip.y>1){this.paths.delete(hand);continue}
      const point={x:tip.x*aspect,y:tip.y,time:now}
      let path=this.paths.get(hand)??[]
      const previous=path[path.length-1]
      if(previous && (now-previous.time>650 || Math.hypot(point.x-previous.x,point.y-previous.y)>.23))path=[]
      const last=path[path.length-1]
      // Ignore tracking jitter. Stillness must never keep an old circle powered.
      if(last && Math.hypot(point.x-last.x,point.y-last.y)<.0025)continue
      path.push(point);path=path.filter(p=>now-p.time<=3200).slice(-100);this.paths.set(hand,path)
      let circle:Circle|undefined
      for(const portion of [1,.8,.6,.45,.3]){
        circle=circleFromPath(path.slice(-Math.max(8,Math.round(path.length*portion))))
        if(circle)break
      }
      if(!circle)continue
      const cx=circle.x/aspect,cy=circle.y
      if(cx<0||cx>1||cy<0||cy>1)continue
      const radius=Math.max(.045,Math.min(.3,circle.radius*1.2))
      const strength=Math.min(1.4,.24+circle.speed*.85),angularSpeed=circle.direction*Math.min(9,1.5+circle.speed*4)
      let vortex=this.vortices.get(hand)
      if(!vortex||Math.hypot((vortex.x-cx)*aspect,vortex.y-cy)>Math.max(radius,vortex.radius)*1.6){
        vortex={hand,x:cx,y:cy,radius,strength:strength*.35,phase:0,angularSpeed};this.vortices.set(hand,vortex)
      }else{
        vortex.x+=(cx-vortex.x)*.22;vortex.y+=(cy-vortex.y)*.22;vortex.radius+=(radius-vortex.radius)*.18
        vortex.strength+=(strength-vortex.strength)*.32;vortex.angularSpeed+=(angularSpeed-vortex.angularSpeed)*.25
      }
    }
    for(const [hand,path] of this.paths)if(!seen.has(hand)&&now-(path[path.length-1]?.time??0)>650)this.paths.delete(hand)
  }
  step(dt:number):Vortex[]{
    dt=Math.max(0,Math.min(.1,dt))
    for(const [hand,vortex] of this.vortices){
      vortex.phase+=vortex.angularSpeed*dt*(.25+.75*Math.min(1,vortex.strength))
      vortex.strength*=Math.exp(-dt*.8)
      if(vortex.strength<.012)this.vortices.delete(hand)
    }
    return [...this.vortices.values()].map(v=>({...v}))
  }
}
