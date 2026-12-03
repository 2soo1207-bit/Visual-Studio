import assert from 'node:assert/strict'
import { RubberHuman,deform,toLocal,toScreen,contains } from '../src/rubber-human/model.ts'
import { RubberHands } from '../src/rubber-human/tracking.ts'

const pose={center:{x:.7,y:.45},width:.3,roll:.17,oval:Array.from({length:72},(_,i)=>({x:Math.cos(i/72*Math.PI*2)*.5,y:Math.sin(i/72*Math.PI*2)*.72})),cheeks:[]}
const near=(a,b,e=.002)=>assert(Math.hypot(a.x-b.x,a.y-b.y)<e,JSON.stringify({a,b}))
const model=()=>{const m=new RubberHuman();m.pose=structuredClone(pose);m.faceTime=1000;return m}
const grip=(x,y,dx,dy)=>({id:0,anchor:{x,y},offset:{x:dx,y:dy},velocity:{x:0,y:0},target:{x:dx,y:dy},held:true,seen:1000})

near(toLocal(toScreen({x:.23,y:-.33},pose),pose),{x:.23,y:-.33})
assert(contains({x:0,y:0},pose.oval));assert(!contains({x:.8,y:0},pose.oval))
for(const delta of [{x:1.8,y:-.8},{x:-2,y:.6},{x:.2,y:2}]){
 const g=grip(.15,-.2,delta.x,delta.y)
 near(deform(g.anchor,[g]),{x:g.anchor.x+delta.x,y:g.anchor.y+delta.y},.00001)
 near(deform({x:-2,y:-2},[g]),{x:-2,y:-2},.00001)
 // A positive Jacobian means the local sheet has not inverted into angular folds.
 for(let y=-.8;y<=.8;y+=.08)for(let x=-.6;x<=.6;x+=.08){const p=deform({x,y},[g]),a=deform({x:x+.001,y},[g]),b=deform({x,y:y+.001},[g]);assert((a.x-p.x)*(b.y-p.y)-(a.y-p.y)*(b.x-p.x)>0,'long stretches preserve orientation')}
}
console.log('PASS local/screen mirror-independent mapping, smooth exact grab tracking, distant rest and no inverted long-stretch cells')

const m=model(),anchor={x:.27,y:0},start=toScreen(anchor,pose)
m.input([{id:0,point:toScreen({x:1,y:1},pose),closed:true}],1000);assert.equal(m.held,0,'pinching outside the face cannot grab it')
m.input([{id:0,point:start,closed:false}],1010);m.input([{id:0,point:start,closed:true}],1020);assert.equal(m.held,1)
const destination=toScreen({x:1.5,y:-.4},pose)
for(let i=0;i<35;i++){const time=1040+i*16;m.faceTime=time;m.input([{id:0,point:destination,closed:true}],time);m.step(.016,time)}
near(deform(anchor,m.grips),{x:1.5,y:-.4},.003)
const deformedPoint=toScreen(deform({x:.18,y:.12},m.grips),pose),picked=m.pick(deformedPoint)
assert(picked,'a stretched region remains selectable');near(picked,{x:.18,y:.12},.01)
m.input([{id:0,point:destination,closed:false}],1610);assert.equal(m.held,0)
let crossed=false
for(let i=0;i<200;i++){const time=1620+i*16;m.faceTime=time;m.step(.016,time);if(m.grips[0]?.offset.x<0)crossed=true}
assert(crossed,'release has elastic overshoot rather than a linear fade');assert.equal(m.grips.length,0,'released sheet settles completely')
console.log('PASS outside-pinch rejection, held tracking, displaced surface picking and elastic release/settling')

const two=model(),left=toScreen({x:-.32,y:0},pose),right=toScreen({x:.32,y:0},pose)
two.input([{id:0,point:left,closed:true},{id:1,point:right,closed:true}],1000);assert.equal(two.held,2)
two.input([{id:1,point:right,closed:true},{id:0,point:left,closed:true}],1020);assert.equal(two.held,2,'hand array order does not change grip ownership')
two.faceTime=1300;two.step(.1,1300);assert.equal(two.held,2,'one slow inference frame does not drop a valid pinch')
two.input([],1320);assert.equal(two.held,0,'an absent-hand result releases instead of leaving a stuck pinch')
two.loseFace();assert.equal(two.grips.length,0);assert.equal(two.pose,undefined)
console.log('PASS independent two-hand ownership, lost-hand release and face-loss cleanup')

const tracker=new RubberHands()
const hand=(label,x,ratio)=>{const points=Array.from({length:21},()=>({x,y:.5,z:0}));points[0]={x,y:.7,z:0};points[9]={x,y:.6,z:0};points[8]={x,y:.4,z:0};points[4]={x:x+.1*ratio,y:.4,z:0};return{label,points}}
let result=tracker.update([hand('Left',.3,.1),hand('Right',.7,1)],1,1,1000)
assert.equal(result.find(h=>h.id===0).closed,true);assert.equal(result.find(h=>h.id===1).closed,false)
assert(result.find(h=>h.id===0).point.x>.5,'hands match mirrored camera coordinates')
result=tracker.update([hand('Right',.7,1),hand('Left',.3,.45)],1,1,1040);assert.equal(result.find(h=>h.id===0).closed,true,'pinch hysteresis prevents flickering at the threshold')
for(let i=0;i<8;i++)result=tracker.update([hand('Left',.3,1)],1,1,1080+i*40)
assert.equal(result[0].closed,false);tracker.reset()
console.log('PASS MediaPipe thumb/index normalization, mirroring, reordering and open/close hysteresis')
