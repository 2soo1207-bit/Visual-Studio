import { PersonMask } from '../christmas/snow.ts'
import { COLLECTION_LIMIT,HITS_TO_COLLECT,sameTarget } from './collection.ts'
import type { CollectedItem,TargetCutout } from './collection.ts'

export const SWING_MS=300
export const HURT_MS=500
export const SWORD_SLOT=0
const clamp=(value:number)=>Math.max(0,Math.min(1,value))

/** Vanilla Java's first-person swing curve, before the item display transform.
 * Ordered rotations matter: Y, Z, X, then the final Y compensation. */
export function swingPose(progress:number){
  const p=clamp(progress),root=Math.sqrt(p),arc=Math.sin(root*Math.PI)
  return{x:.56-.4*arc,y:-.52+.2*Math.sin(root*Math.PI*2),z:-.72-.2*Math.sin(p*Math.PI),yaw:45-20*Math.sin(p*p*Math.PI),roll:-20*arc,pitch:-80*arc,finalYaw:-45}
}

/** Camera-person targeting replaces Minecraft's entity raycast. Only the fixed
 * central crosshair is tested, using the same cover crop/mirror as the video. */
export class MinecraftGame {
  mask=new PersonMask();selected=0;inventory=false;swings=0;hits=0
  items:CollectedItem[]=[];revision=0;targetHits=0;pendingCapture:TargetCutout|undefined
  person:TargetCutout|undefined;object:TargetCutout|undefined;objectsReady=false
  private sequence:TargetCutout|undefined
  private lastHit=-Infinity
  private started=-Infinity;private hurt=-Infinity
  get armed(){return this.selected===SWORD_SLOT}
  progress(time:number){return clamp((time-this.started)/SWING_MS)}
  swinging(time:number){return time-this.started<SWING_MS}
  hurtAmount(time:number){return time-this.hurt<HURT_MS?1:0}
  personTargeting(time:number){return this.mask.width>0&&time-this.mask.time<500&&this.mask.sample(this.mask.aspect*.5,.5)>=.55}
  target(time:number){return this.personTargeting(time)?this.person&&time-this.person.time<500?this.person:undefined:this.object&&time-this.object.time<1400?this.object:undefined}
  targeting(time:number){return this.personTargeting(time)||Boolean(this.target(time))}
  aimedHits(time:number){const target=this.target(time);return target&&this.sequence&&time-this.lastHit<3000&&sameTarget(this.sequence,target)?this.targetHits:0}
  addItem(item:CollectedItem){if(this.items.length>=COLLECTION_LIMIT)return false;this.items.push(item);this.revision++;return true}
  removeItem(id:string){this.items=this.items.filter(item=>item.id!==id);this.revision++}
  attack(time:number){
    if(this.inventory||!this.armed)return{swung:false,hit:false}
    // Vanilla permits a swing restart once half of the preceding swing elapsed.
    if(time-this.started<SWING_MS*.5)return{swung:false,hit:false}
    this.started=time;this.swings++
    const hit=this.targeting(time)
    if(hit){
      this.hurt=time;this.hits++
      const target=this.target(time)
      if(target){
        if(!this.sequence||time-this.lastHit>=3000||!sameTarget(this.sequence,target))this.targetHits=0
        this.sequence=target;this.lastHit=time;this.targetHits++
        if(this.targetHits>=HITS_TO_COLLECT){this.pendingCapture=target;this.targetHits=0;this.sequence=undefined}
      }
    }
    return{swung:true,hit}
  }
  select(slot:number){if(Number.isInteger(slot)&&slot>=0&&slot<9){this.selected=slot;this.started=-Infinity}}
  clear(){this.started=-Infinity;this.hurt=-Infinity;this.inventory=false;this.mask.clear();this.person=undefined;this.object=undefined;this.sequence=undefined;this.targetHits=0;this.pendingCapture=undefined;this.objectsReady=false;this.lastHit=-Infinity}
}
