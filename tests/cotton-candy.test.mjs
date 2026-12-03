import assert from 'node:assert/strict'
import { CottonSimulation } from '../src/cotton-candy/simulation.ts'
import { CottonHandTracker } from '../src/cotton-candy/hands.ts'
const hand=(id,x,y,pinch=2)=>({id,index:{x,y},thumb:{x:x+.003,y},pinch,tips:Array.from({length:5},()=>({x,y}))})
function wind({period=1,direction=1,both=false,aspect=1,cycles=4}={}){
 const model=new CottonSimulation();model.resize(aspect)
 const frames=Math.round(period*cycles/.04)
 for(let i=0;i<=frames;i++){
  const angle=i*.04/period*Math.PI*2,x=model.anchor.x+Math.cos(angle)*.1,y=.46+Math.sin(angle)*.1*direction
  const hands=[hand(0,x,y)];if(both)hands.push(hand(1,model.anchor.x+Math.cos(-angle)*.12,.46+Math.sin(-angle)*.12))
  model.input(hands,1000+i*40);model.step(.04,1000+i*40)
 }
 return {model,now:1000+frames*40}
}
const normal=wind(),reverse=wind({direction:-1}),fast=wind({period:.6,cycles:2}),slow=wind({period:2,cycles:2})
assert(normal.model.turns>3.8&&normal.model.turns<4.1,'true circular motion grows candy')
assert(reverse.model.turns>3.8,'both winding directions work')
assert(normal.model.fibers.length>500,'hundreds of individually accumulated fibers')
assert(fast.model.fullness>slow.model.fullness*1.1,'speed affects fullness for equal rotations')
assert(fast.model.fibers.length>slow.model.fibers.length,'fast rotations lay denser fibers')
assert(wind({both:true}).model.turns>normal.model.turns*1.9,'both index fingers wind independently')
assert(wind({aspect:.46}).model.turns>3.8,'portrait screen uses physical distance, not stretched screen coordinates')
const waving=new CottonSimulation()
for(let i=0;i<180;i++){waving.input([hand(0,.5+Math.sin(i*.12)*.12,.4)],1000+i*40);waving.step(.04,1000+i*40)}
assert.equal(waving.fibers.length,0,'left/right waving does not deposit sugar')
const outside=new CottonSimulation()
for(let i=0;i<180;i++){outside.input([hand(0,.77+Math.cos(i*.15)*.07,.45+Math.sin(i*.15)*.07)],1000+i*40);outside.step(.04,1000+i*40)}
assert.equal(outside.fibers.length,0,'circles away from the stick are rejected')
const approach=new CottonSimulation()
for(let i=0;i<12;i++)approach.input([hand(0,.7-i*.009,.18+i*.024)],1000+i*40)
for(let i=0;i<39;i++){
 const angle=i*.04*Math.PI*2
 approach.input([hand(0,.5+Math.cos(angle)*.1,.46+Math.sin(angle)*.1)],1500+i*40);approach.step(.04,1500+i*40)
}
assert(approach.turns>.8,'a straight approach does not poison the following circular gesture')
const stopped=normal.model.fibers.length
for(let i=0;i<100;i++){normal.model.input([hand(0,.6,.46)],normal.now+40+i*40);normal.model.step(.04,normal.now+40+i*40)}
assert.equal(normal.model.fibers.length,stopped,'holding the finger still does not grow candy')
console.log('PASS cotton winding: both directions, physical aspect, speed/fullness, ten-finger input, false-positive rejection, stillness')

const {model,now}=wind({cycles:5});const initial=model.fullness,r=model.radius
model.finish();const fiberCount=model.fibers.length
model.input([hand(0,.5-r.x*.7,.46,.1),hand(1,.5+r.x*.7,.46,.1)],now+40)
assert.equal(model.grabs.size,2,'opposite pinch contacts grab the candy')
model.input([hand(0,.5-r.x*1.25,.46,.1),hand(1,.5+r.x*1.25,.46,.1)],now+80);model.step(.04,now+80)
assert(model.stretching>1.7,'separating hands stretches candy')
assert(model.deform({x:r.x*.7,y:0}).x>.5+r.x*.8,'fiber positions deform towards pinching fingers')
assert.equal(model.tears,0,'moderate stretching stays connected')
for(let i=0;i<6;i++){
 model.input([hand(0,.5-r.x*2.2,.46,.1),hand(1,.5+r.x*2.2,.46,.1)],now+120+i*40);model.step(.04,now+120+i*40)
}
assert.equal(model.tears,1,'large sustained pull breaks the connecting fibers')
assert(model.flakes.length>=20&&model.fullness<initial,'tear emits airborne tufts and removes cotton')
assert(model.fibers.length<fiberCount,'torn fibers are removed from the accumulated body')
model.input([hand(0,.5-r.x*2.2,.46,.1),hand(1,.5+r.x*2.2,.46,.1)],now+400)
assert.equal(model.grabs.size,0,'closed fingers cannot immediately re-grab after tearing')
model.input([hand(0,.5,.46,2)],now+440);model.input([hand(0,.5,.46,.1)],now+480)
assert.equal(model.grabs.size,1,'opening and pinching again restores grabbing')
const before=model.center.x
model.input([hand(0,.6,.46,.1)],now+520)
for(let i=0;i<10;i++)model.step(.02,now+520+i*20)
assert(model.center.x>before+.02,'a held candy follows with spring motion')
model.release();for(let i=0;i<140;i++)model.step(.04,now+800+i*40)
assert(Math.abs(model.center.x-model.anchor.x)<.002,'released cotton settles back to the stick')
assert.equal(model.flakes.length,0,'airborne fragments expire')
model.reset(2);assert.equal(model.fibers.length,0);assert.equal(model.color,2);assert.equal(model.finished,false)
console.log('PASS cotton pinch: two-hand stretching, fiber deformation, tearing, fragments, re-grab, spring return, color reset')

const sameSide=wind({cycles:4});sameSide.model.input([hand(0,.55,.46,.1),hand(1,.58,.46,.1)],sameSide.now+40)
sameSide.model.input([hand(0,.3,.46,.1),hand(1,.8,.46,.1)],sameSide.now+80)
for(let i=0;i<10;i++)sameSide.model.step(.04,sameSide.now+80+i*40)
assert.equal(sameSide.model.tears,0,'same-side pinches do not count as grabbing opposite sides')
sameSide.model.step(.04,sameSide.now+2000);assert.equal(sameSide.model.grabs.size,0,'lost tracking releases contacts')

const raw=(x)=>{const points=Array.from({length:21},(_,i)=>({x:x+(i%5)*.01,y:.5+i*.006,z:0}));points[0]={x,y:.7,z:0};points[9]={x,y:.5,z:0};points[8]={x:x+.02,y:.45,z:0};points[4]={x:x+.025,y:.45,z:0};return {label:'Right',points}}
const tracker=new CottonHandTracker(),a=raw(.2),b=raw(.7)
const tracked=tracker.update([a,b],1,1,true,1000)
assert.equal(tracked.length,2);assert.equal(tracked.flatMap(h=>h.tips).length,10);assert(tracked.every(h=>h.pinch<.1),'palm-scaled thumb/index pinch distance')
const again=tracker.update([b,a],1,1,true,1040)
assert(again.find(h=>h.id===0).index.x>.7,'hand identities survive reversed MediaPipe array order and mirroring')
tracker.reset();assert.deepEqual(tracker.update([],1,1,true,1100),[])
const labeledTracker=new CottonHandTracker()
labeledTracker.update([{...raw(.2),label:'Left'},raw(.7)],1,1,true,1000)
const crossing=labeledTracker.update([raw(.19),{...raw(.71),label:'Left'}],1,1,true,1400)
assert(crossing.find(h=>h.id===0).index.x<.4,'distinct handedness preserves the left hand when wrists cross')
for(const interval of [40,200]){
 const cameraTracker=new CottonHandTracker(),candy=new CottonSimulation(),aspect=4/3;candy.resize(aspect)
 for(let time=0;time<8000;time+=interval){
  const angle=time/1800*Math.PI*2,x=aspect*.5+Math.cos(angle)*.1,y=.46+Math.sin(angle)*.1
  const map=(x,y)=>({x:.5+(.5-x/aspect)*.75,y,z:0}),points=Array.from({length:21},()=>map(x,y+.06))
  points[0]=map(x,y+.18);points[9]=map(x,y+.06);points[8]=map(x,y);points[4]=map(x+.1,y)
  candy.input(cameraTracker.update([{label:'Right',points}],16/9,aspect,true,1000+time),1000+time);candy.step(interval/1000,1000+time)
 }
 assert(candy.turns>3.5,'camera cover/mirror/handedness/smoothing feeds complete orbits, including 5 FPS tracking')
}
console.log('PASS cotton tracking: palm-normalized pinch, mirror, stable hand identities, all ten tips, reset')
