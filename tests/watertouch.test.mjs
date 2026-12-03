import assert from 'node:assert/strict'
import { coverScale, screenPoint, FingertipTracker, FINGERTIPS } from '../src/watertouch/tracking.ts'
assert.deepEqual(coverScale(16/9,4/3),{x:.75,y:1})
assert.deepEqual(screenPoint({x:.25,y:.75},1,1,true),{x:.75,y:.75})
assert.deepEqual(screenPoint({x:.25,y:.75},1,1,false),{x:.25,y:.75})
const hand=(x,y)=>({label:'Right',points:Array.from({length:21},(_,i)=>({x:x+(i%5)*.01,y:y+i*.005,z:0}))})
const tracker=new FingertipTracker(),left=hand(.2,.2),right=hand(.7,.2)
const first=tracker.update([left,right],1,1,true,1000)
assert.equal(first.tips.length,10);assert.equal(first.strokes.length,10)
assert.deepEqual(first.tips.slice(0,5).map(t=>t.x),FINGERTIPS.map(i=>1-left.points[i].x))
const moved=tracker.update([hand(.71,.21),hand(.21,.21)],1,1,true,1050)
assert.equal(moved.tips.length,10)
for(const stroke of moved.strokes)assert(Math.hypot(stroke.x-stroke.px,stroke.y-stroke.py)<.03,'reordering hands cannot create a long connecting wake')
tracker.update([],1,1,true,1100)
const returned=tracker.update([hand(.9,.8)],1,1,true,1150)
assert(returned.strokes.every(s=>s.x===s.px&&s.y===s.py),'reappearing hands begin a fresh contact')
tracker.reset();assert.equal(tracker.update([],16/9,1,true,1200).tips.length,0)
console.log('PASS WaterTouch: ten fingertip landmarks, mirrored cover mapping, two-hand identity matching, occlusion and reset')

const { VortexField } = await import('../src/watertouch/vortices.ts')
function drawCircles(period=1,direction=1,aspect=1,both=false){
 const field=new VortexField();let state=[]
 for(let frame=0;frame<=150;frame++){
  const time=frame*.04,angle=time/period*Math.PI*2
  const tips=[{id:1,x:.32+Math.cos(angle)*.09/aspect,y:.5+Math.sin(angle)*.09*direction}]
  if(both)tips.push({id:6,x:.73+Math.cos(angle)*.07/aspect,y:.5-Math.sin(angle)*.07*direction})
  field.track(tips,1000+time*1000,aspect);state=field.step(.04)
 }
 return {field,state}
}
const clockwise=drawCircles(),counter=drawCircles(1,-1)
assert.equal(clockwise.state.length,1);assert.equal(counter.state.length,1)
assert(clockwise.state[0].angularSpeed>0);assert(counter.state[0].angularSpeed<0)
assert(Math.abs(clockwise.state[0].x-.32)<.015&&Math.abs(clockwise.state[0].y-.5)<.015,'vortex forms at circle center')
const slow=drawCircles(2.2),fast=drawCircles(.65)
assert(fast.state[0].strength>slow.state[0].strength*1.3,'faster circles drive stronger vortices')
const two=drawCircles(1,1,16/9,true)
assert.equal(two.state.length,2);assert(two.state.some(v=>v.hand===0)&&two.state.some(v=>v.hand===1))
assert(two.state[0].angularSpeed*two.state[1].angularSpeed<0,'each hand keeps its own drawing direction')
const portrait=drawCircles(1,1,.5)
assert.equal(portrait.state.length,1);assert(Math.abs(portrait.state[0].radius-clockwise.state[0].radius)<.005,'circle measurement uses physical aspect ratio')
const initialStrength=clockwise.state[0].strength,initialPhase=clockwise.state[0].phase
let fading=[]
for(let frame=0;frame<30;frame++){
 clockwise.field.track([{id:1,x:.41,y:.5}],7100+frame*40,1)
 fading=clockwise.field.step(.04)
}
assert(fading[0].strength<initialStrength*.5,'stationary finger does not recharge old circles')
assert(fading[0].phase>initialPhase,'vortex continues turning while it fades')
clockwise.field.release();for(let frame=0;frame<250;frame++)fading=clockwise.field.step(.04)
assert.equal(fading.length,0,'vortices fully disappear without continued circular input')
const nonCircular=new VortexField()
for(let frame=0;frame<100;frame++){
 nonCircular.track([{id:1,x:.1+frame*.006,y:.5},{id:6,x:.7+(frame%2)*.001,y:.5}],frame*40,1);nonCircular.step(.04)
}
assert.equal(nonCircular.step(.04).length,0,'straight movement and stationary jitter cannot create vortices')
const otherFinger=new VortexField()
for(let frame=0;frame<100;frame++){
 const angle=frame*.25;otherFinger.track([{id:0,x:.5+Math.cos(angle)*.1,y:.5+Math.sin(angle)*.1}],frame*40,1);otherFinger.step(.04)
}
assert.equal(otherFinger.step(.04).length,0,'only index fingers create vortices')
two.field.reset();assert.equal(two.field.step(.04).length,0,'clear removes both vortices')
console.log('PASS vortices: circular gestures, direction, speed-dependent strength, independent hands, portrait ratio, stillness decay, false-positive rejection, reset')

const mappedTracker=new FingertipTracker(),mappedField=new VortexField()
let mapped=[]
for(let frame=0;frame<150;frame++){
 const angle=frame*.04*Math.PI*2
 const hands=[hand(.2,.2),hand(.7,.2)]
 hands[0].points[8]={x:.25+Math.cos(angle)*.07,y:.5+Math.sin(angle)*.07,z:0}
 hands[1].points[8]={x:.7+Math.cos(angle)*.07,y:.5-Math.sin(angle)*.07,z:0}
 const result=mappedTracker.update(frame%2?hands.reverse():hands,1,1,true,1000+frame*40)
 mappedField.track(result.tips,1000+frame*40,1);mapped=mappedField.step(.04)
}
assert.equal(mapped.length,2,'mirrored MediaPipe coordinates and alternating hand result order feed both gesture paths')
console.log('PASS integration: fingertip tracking → mirror → stable hand IDs → independent vortex gestures')

const sparse=new VortexField();let sparseState=[]
for(let frame=0;frame<40;frame++){
 const angle=frame*.25/2.4*Math.PI*2
 sparse.track([{id:1,x:.5+Math.cos(angle)*.08,y:.5+Math.sin(angle)*.08}],frame*250,1)
 sparseState=sparse.step(.1)
}
assert.equal(sparseState.length,1,'slow inference frames still complete a circular gesture')
console.log('PASS low-frame-rate circle tracking')

const intermittent=new VortexField();let intermittentState=[]
for(let frame=0;frame<150;frame++){
 const angle=frame*.04*Math.PI*2
 intermittent.track(frame%6===0?[]:[{id:1,x:.5+Math.cos(angle)*.09,y:.5+Math.sin(angle)*.09}],1000+frame*40,1)
 intermittentState=intermittent.step(.04)
}
assert.equal(intermittentState.length,1,'brief hand-detection gaps do not discard a circle in progress')
console.log('PASS intermittent hand-presence recovery')
