import assert from 'node:assert/strict'
import { BotanicalSimulation,randomFrom } from '../src/flower-leaf/simulation.ts'
const hand=(id,point,pinch)=>({id,index:{x:point.x-.002,y:point.y},thumb:{x:point.x+.002,y:point.y},pinch,tips:Array.from({length:5},()=>({...point}))})
let clock=1000
function advance(model,frames=12,hands){for(let i=0;i<frames;i++){clock+=20;if(hands)model.input(hands,clock);model.step(.02,clock)}}
function pluck(model){
 const organ=model.organs.find(o=>!o.removed),point=model.point(organ,.77)
 model.input([hand(0,point,2)],clock);model.input([hand(0,point,.1)],clock+1)
 assert.equal(model.grips.size,1,'thumb/index pinch grabs a visible organ')
 const pulled={x:point.x+Math.cos(organ.angle)*.12,y:point.y+Math.sin(organ.angle)*.12}
 advance(model,10,[hand(0,pulled,.1)])
 assert.equal(model.grips.size,0,'a sufficiently sustained pull detaches once')
 model.input([hand(0,pulled,2)],clock+1)
}
const counts={flower:new Set(),leaf:new Set()},parities=new Set()
for(const mode of ['flower','leaf'])for(let seed=1;seed<24;seed++){
 const model=new BotanicalSimulation(randomFrom(seed*417));model.resize(1.4);model.reset(mode)
 const original=model.remaining;counts[mode].add(original);parities.add(original%2)
 assert(original>=(mode==='flower'?11:7)&&original<=(mode==='flower'?19:13))
 assert.equal(model.happy,true)
 for(let i=0;i<original;i++){
  const was=model.happy;pluck(model);assert.equal(model.remaining,original-i-1)
  assert.equal(model.happy,i===original-1?true:!was,'weather alternates, except final organ always ends sunny')
 }
 assert.equal(model.ending,true);assert.equal(model.removed,original);assert.equal(model.happy,true)
 advance(model,100);assert(model.celebration>.95&&model.weather>.95,'happy ending and large sunshine settle in')
 const old=model.remaining;model.input([hand(0,{x:.5,y:.4},.1)],clock);advance(model,10)
 assert.equal(model.remaining,old,'an empty stem cannot trigger further removals')
 model.reset(mode);assert.notEqual(model.remaining,original,'replay draws a fresh different random count');assert.equal(model.removed,0);assert.equal(model.ending,false);assert.equal(model.happy,true)
}
assert(counts.flower.size>=7&&counts.leaf.size>=5,'both modes generate varied counts');assert.equal(parities.size,2,'odd and even counts are tested')
console.log('PASS Flower & Leaf: random counts, both parities, alternating weather, forced sunny finale, replay')

const model=new BotanicalSimulation(randomFrom(82)),a=model.organs[0],p=model.point(a,.75)
model.input([hand(0,p,.1)],clock);advance(model,8,[hand(0,p,.1)])
assert.equal(model.removed,0,'pinching without pulling does not remove anything')
const slight={x:p.x+.025,y:p.y-.015};advance(model,9,[hand(0,slight,.1)])
assert.equal(model.removed,0);const bent=model.organs.find(o=>o.id===model.grips.get(0).organ);assert(Math.hypot(bent.bend.x,bent.bend.y)>.015,'organ bends before detaching')
model.input([hand(0,slight,2)],clock+1);advance(model,120)
assert(Math.hypot(bent.bend.x,bent.bend.y)<.001,'released unplucked organ springs back')
const one=model.organs[0],two=model.organs[Math.floor(model.organs.length/2)],p1=model.point(one,.8),p2=model.point(two,.8)
model.input([hand(0,p1,2),hand(1,p2,2)],clock);model.input([hand(0,p1,.1),hand(1,p2,.1)],clock+1)
assert.equal(model.grips.size,2,'both hands can independently hold different organs')
assert.notEqual(model.grips.get(0).organ,model.grips.get(1).organ,'hands cannot hold the same organ')
model.input([],clock+20);assert.equal(model.grips.size,0,'missing hands release contacts')
model.pointerDown(-1,p1);assert.equal(model.grips.size,1);model.pointerMove(-1,{x:p1.x-.15,y:p1.y});advance(model,12);assert.equal(model.removed,1,'pointer and touch use the same plucking physics')
const fallen=model.organs.find(o=>o.removed),originalY=fallen.position.y;advance(model,100);assert(fallen.position.y>originalY,'detached organ falls under gravity');assert(Math.abs(fallen.rotation)>0,'detached organ turns in the breeze')
model.resize(.46);assert.equal(model.grips.size,0);assert(Math.abs(model.center.x-.23)<1e-6,'portrait resizing centers the composition')
model.reset('leaf');model.pointerDown(-1,model.point(model.organs[0],.75));model.release();assert.equal(model.grips.size,0)
const slow=new BotanicalSimulation(randomFrom(9)),slowOrgan=slow.organs[0],slowPoint=slow.point(slowOrgan,.77),slowCount=slow.remaining
slow.pointerDown(-1,slowPoint);slow.pointerMove(-1,{x:slowPoint.x+.13,y:slowPoint.y-.08});slow.step(.2,clock+200)
assert.equal(slow.remaining,slowCount-1,'a 200 ms pull still detaches when rendering at 5 FPS')
assert(slow.organs.every(o=>Number.isFinite(o.bend.x)&&Number.isFinite(o.bend.y)),'substeps keep low-frame-rate springs stable')
console.log('PASS interaction: bend/release, independent pinches, occlusion, pointer fallback, drifting fall, resize, cleanup')
