import { screenPoint } from '../watertouch/tracking.ts'
import type { Landmark } from '../watertouch/tracking.ts'

export type Point={x:number;y:number}
export type Pose={center:Point;width:number;roll:number;oval:Point[];cheeks:Point[]}
export type Pinch={id:number;point:Point;closed:boolean}
export type Grip={id:number;anchor:Point;offset:Point;velocity:Point;target:Point;held:boolean;seen:number}
export const OVAL=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109]
export const FLOW_STEPS=24
export const PATCH={width:1.4,height:1.9}
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y)
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
export function toLocal(point:Point,pose:Pose):Point{const x=(point.x-pose.center.x)/pose.width,y=(point.y-pose.center.y)/pose.width,c=Math.cos(pose.roll),s=Math.sin(pose.roll);return{x:x*c+y*s,y:-x*s+y*c}}
export function toScreen(point:Point,pose:Pose):Point{const c=Math.cos(pose.roll),s=Math.sin(pose.roll);return{x:pose.center.x+(point.x*c-point.y*s)*pose.width,y:pose.center.y+(point.x*s+point.y*c)*pose.width}}
export function contains(point:Point,polygon:Point[]){let inside=false;for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){const a=polygon[i]!,b=polygon[j]!;if((a.y>point.y)!==(b.y>point.y)&&point.x<(b.x-a.x)*(point.y-a.y)/(b.y-a.y)+a.x)inside=!inside}return inside}

/** Integrate a moving, smooth pull field. Substeps keep long stretches curved,
 * without the flipped triangles produced by a single large vertex displacement. */
export function deform(point:Point,grips:Grip[]):Point{
  const p={...point}
  for(const grip of grips){
    const d=grip.offset,radius=.28+Math.min(.12,Math.hypot(d.x,d.y)*.035),stepX=d.x/FLOW_STEPS,stepY=d.y/FLOW_STEPS
    for(let i=0;i<FLOW_STEPS;i++){
      const x=p.x-grip.anchor.x-stepX*i,y=p.y-grip.anchor.y-stepY*i,weight=Math.exp(-(x*x+y*y)/(radius*radius))
      p.x+=stepX*weight;p.y+=stepY*weight
    }
  }
  return p
}

export class RubberHuman {
  pose:Pose|undefined;grips:Grip[]=[];cursors:Pinch[]=[];faceTime=0
  private closed=new Set<number>();private lastPose=0
  get held(){return this.grips.filter(g=>g.held).length}
  get stretching(){return this.grips.some(g=>g.held||Math.hypot(g.offset.x,g.offset.y)>.001)}
  face(points:Landmark[],videoAspect:number,aspect:number,time:number){
    if(points.length<455){if(time-this.faceTime>450)this.loseFace();return}
    const physical=(i:number)=>{const p=screenPoint(points[i]!,videoAspect,aspect,true);return{x:p.x*aspect,y:p.y}}
    const left=physical(454),right=physical(234),top=physical(10),chin=physical(152)
    const width=distance(left,right)
    if(!Number.isFinite(width)||width<.045)return
    const raw:Pose={center:{x:(top.x+chin.x)/2,y:(top.y+chin.y)/2},width,roll:Math.atan2(right.y-left.y,right.x-left.x),oval:[],cheeks:[physical(50),physical(280),physical(101),physical(330)]}
    const old=this.pose,alpha=old?1-Math.exp(-Math.min(.15,(time-this.lastPose)/1000)*24):1
    if(old){raw.center={x:mix(old.center.x,raw.center.x,alpha),y:mix(old.center.y,raw.center.y,alpha)};raw.width=mix(old.width,width,alpha);const angle=Math.atan2(Math.sin(raw.roll-old.roll),Math.cos(raw.roll-old.roll));raw.roll=old.roll+angle*alpha}
    raw.oval=OVAL.map(i=>toLocal(physical(i),raw));this.pose=raw;this.faceTime=time;this.lastPose=time
  }
  loseFace(){this.pose=undefined;this.grips=[];this.closed.clear()}
  reset(){this.grips=[];this.cursors=[];this.closed.clear()}
  /** Hit-test the displaced surface, rather than the original face rectangle. */
  pick(screen:Point):Point|undefined{
    const pose=this.pose;if(!pose)return
    const target=toLocal(screen,pose)
    if(!this.grips.length)return contains(target,pose.oval)?target:undefined
    let best={x:0,y:0},error=Infinity
    for(let y=-.8;y<=.8;y+=.08)for(let x=-.6;x<=.6;x+=.08){const p={x,y};if(!contains(p,pose.oval))continue;const d=distance(deform(p,this.grips),target);if(d<error){best=p;error=d}}
    // Invert the same smooth field used by the GPU, starting near the surface.
    for(let i=0;i<18;i++){
      const p=deform(best,this.grips),dx=p.x-target.x,dy=p.y-target.y;if(Math.hypot(dx,dy)<.0005)break
      const e=.001,a=deform({x:best.x+e,y:best.y},this.grips),b=deform({x:best.x,y:best.y+e},this.grips)
      const ax=(a.x-p.x)/e,ay=(a.y-p.y)/e,bx=(b.x-p.x)/e,by=(b.y-p.y)/e,det=ax*by-ay*bx
      if(Math.abs(det)<.0001)break
      const sx=(by*dx-bx*dy)/det,sy=(-ay*dx+ax*dy)/det,scale=Math.min(1,.12/Math.max(.001,Math.hypot(sx,sy)))
      best={x:best.x-sx*scale,y:best.y-sy*scale}
    }
    return contains(best,pose.oval)&&distance(deform(best,this.grips),target)<.035?best:undefined
  }
  input(hands:Pinch[],time:number){
    this.cursors=hands
    if(!this.pose)return
    for(const hand of hands){
      let grip=this.grips.find(g=>g.id===hand.id&&g.held)
      if(hand.closed&&!this.closed.has(hand.id)&&!grip){
        const anchor=this.pick(hand.point)
        if(anchor&&this.held<2&&!this.grips.some(g=>g.held&&distance(g.anchor,anchor)<.16)){
          this.grips=this.grips.filter(g=>g.id!==hand.id)
          if(this.grips.length>=2)this.grips.splice(this.grips.findIndex(g=>!g.held),1)
          grip={id:hand.id,anchor,offset:{x:0,y:0},velocity:{x:0,y:0},target:{x:0,y:0},held:true,seen:time};this.grips.push(grip)
        }
      }
      if(hand.closed)this.closed.add(hand.id);else this.closed.delete(hand.id)
      if(grip){grip.seen=time;if(!hand.closed){this.release(grip);continue}const p=toLocal(hand.point,this.pose);grip.target={x:p.x-grip.anchor.x,y:p.y-grip.anchor.y}}
    }
    for(const grip of this.grips)if(grip.held&&!hands.some(h=>h.id===grip.id)&&time-grip.seen>180)this.release(grip)
    for(const id of this.closed)if(!hands.some(h=>h.id===id))this.closed.delete(id)
  }
  private release(grip:Grip){grip.held=false;grip.velocity.x*=.25;grip.velocity.y*=.25}
  step(elapsed:number,time:number){
    if(time-this.faceTime>650){this.loseFace();return}
    const dt=Math.max(0,Math.min(.1,elapsed)),steps=Math.max(1,Math.ceil(dt/.008)),h=dt/steps
    for(const grip of this.grips){
      // A single slow inference/render frame must not drop a valid pinch.
      // Explicit open/absent-hand results still release immediately/after 180 ms.
      if(grip.held&&time-grip.seen>650)this.release(grip)
      if(grip.held){const alpha=1-Math.exp(-dt*38),x=grip.offset.x,y=grip.offset.y;grip.offset.x=mix(x,grip.target.x,alpha);grip.offset.y=mix(y,grip.target.y,alpha);if(dt>0){grip.velocity.x=(grip.offset.x-x)/dt;grip.velocity.y=(grip.offset.y-y)/dt}}
      else for(let i=0;i<steps;i++){grip.velocity.x+=(-105*grip.offset.x-12*grip.velocity.x)*h;grip.velocity.y+=(-105*grip.offset.y-12*grip.velocity.y)*h;grip.offset.x+=grip.velocity.x*h;grip.offset.y+=grip.velocity.y*h}
    }
    this.grips=this.grips.filter(g=>g.held||Math.hypot(g.offset.x,g.offset.y)>.0005||Math.hypot(g.velocity.x,g.velocity.y)>.003)
  }
}
