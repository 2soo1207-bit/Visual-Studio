import { screenPoint } from '../watertouch/tracking.ts'
import type { Landmark } from '../watertouch/tracking.ts'

export const OPEN_RATIO=.055,CLOSE_RATIO=.026
export const FACE_FRESH_MS=400
export const INNER_LIPS=[78,191,80,81,82,13,312,311,310,415,308,324,318,402,317,14,87,178,88,95] as const
export type MouthPose={x:number;y:number;rx:number;ry:number;angle:number;ratio:number;open:boolean;edge:'opened'|'closed'|null;confirmedClosed:boolean;time:number;lips:{x:number;y:number}[]}
const distance=(a:{x:number;y:number},b:{x:number;y:number})=>Math.hypot(a.x-b.x,a.y-b.y)

/** Inner lips 13/14 locate the real opening; cheek/forehead landmarks are used
 * only as a scale reference, never as a collision or control position. */
export class MouthTracker {
  pose:MouthPose|undefined
  private open=false;private candidate:boolean|undefined;private candidateSince=0;private samples=0
  reset(){this.pose=undefined;this.open=false;this.candidate=undefined;this.samples=0}
  update(points:Landmark[],videoAspect:number,aspect:number,time:number):MouthPose|undefined {
    const indices=[13,14,78,308,234,454,10,152,...INNER_LIPS]
    if(!(videoAspect>0&&aspect>0)||indices.some(index=>!points[index]||!Number.isFinite(points[index]!.x+points[index]!.y))){this.reset();return}
    const physical=(index:number)=>({x:points[index]!.x*videoAspect,y:points[index]!.y})
    const faceSize=Math.max(distance(physical(234),physical(454)),distance(physical(10),physical(152))*.65)
    if(faceSize<.08){this.reset();return}
    const rawRatio=distance(physical(13),physical(14))/faceSize
    const projected=(index:number)=>{const p=screenPoint(points[index]!,videoAspect,aspect,true);return{x:p.x*aspect,y:p.y}}
    const top=projected(13),bottom=projected(14),left=projected(78),right=projected(308)
    const x=(top.x+bottom.x)/2,y=(top.y+bottom.y)/2
    if(x<-.05||x>aspect+.05||y<-.05||y>1.05){this.reset();return}
    const previous=this.pose,fresh=previous&&time-previous.time<FACE_FRESH_MS
    if(previous&&!fresh){this.open=false;this.candidate=undefined;this.samples=0}
    const dt=fresh?Math.max(.008,(time-previous.time)/1000):.06,alpha=1-Math.exp(-dt*44)
    const ratio=fresh?previous.ratio+(rawRatio-previous.ratio)*.78:rawRatio
    const desired=this.open?ratio>CLOSE_RATIO:ratio>=OPEN_RATIO
    let edge:MouthPose['edge']=null
    // Two observations and a short dwell reject a single noisy landmark frame.
    if(desired!==this.open){
      if(this.candidate!==desired){this.candidate=desired;this.candidateSince=time;this.samples=1}else this.samples++
      if(this.samples>=2&&time-this.candidateSince>=25){this.open=desired;edge=desired?'opened':'closed';this.candidate=undefined;this.samples=0}
    }else{this.candidate=undefined;this.samples=0}
    let angle=Math.atan2(right.y-left.y,right.x-left.x)
    if(fresh)angle=previous.angle+Math.atan2(Math.sin(angle-previous.angle),Math.cos(angle-previous.angle))*alpha
    const pose:MouthPose={x:fresh?previous.x+(x-previous.x)*alpha:x,y:fresh?previous.y+(y-previous.y)*alpha:y,rx:distance(left,right)*.48,ry:Math.max(.002,distance(top,bottom)*.52),angle,ratio,open:this.open,edge,confirmedClosed:!this.open&&ratio<=CLOSE_RATIO,time,lips:INNER_LIPS.map(projected)}
    this.pose=pose;return pose
  }
}

/** Rotated opening ellipse in screen-height units, with a small food-edge
 * allowance. A face center, nose position, or closed lip can never capture. */
export function insideMouth(point:{x:number;y:number;r:number},mouth:MouthPose){
  if(!mouth.open)return false
  const dx=point.x-mouth.x,dy=point.y-mouth.y,c=Math.cos(mouth.angle),s=Math.sin(mouth.angle)
  const x=dx*c+dy*s,y=-dx*s+dy*c
  return(x/(mouth.rx+point.r*.3))**2+(y/(mouth.ry+point.r*.3))**2<=1
}
