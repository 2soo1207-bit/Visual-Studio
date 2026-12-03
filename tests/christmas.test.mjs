import assert from 'node:assert/strict'
import { ChristmasMagic } from '../src/christmas/model.ts'
import { CircleGesture,ChristmasTracker } from '../src/christmas/tracking.ts'
import { PersonMask,Snowfall } from '../src/christmas/snow.ts'

const face={nose:{x:.5,y:.45},chin:{x:.5,y:.58},top:{x:.5,y:.29},mouth:{x:.5,y:.51},left:{x:.39,y:.43},right:{x:.61,y:.43},eyeL:{x:.445,y:.395},eyeR:{x:.555,y:.395},width:.22,height:.29,roll:0}
const hand=(id,x,y,extra={})=>({id,index:{x,y},thumb:{x:x+.01,y},palm:{x,y:y+.07},span:.09,pinch:1,open:false,fist:false,cupped:false,size:.09,points:[],...extra})
for(const direction of [-1,1]){
  const circle=new CircleGesture();let detected
  for(let i=0;i<=40;i++){const a=direction*i/40*Math.PI*2;detected??=circle.add({x:.5+Math.cos(a)*.12,y:.3+Math.sin(a)*.12},i*60)}
  assert(detected&&Math.abs(detected.radius-.12)<.02)
}
const wave=new CircleGesture();for(let i=0;i<100;i++)assert.equal(wave.add({x:.5+Math.sin(i*.3)*.14,y:.3+Math.sin(i*.6)*.008},i*60),undefined)
console.log('PASS coherent circles in either direction; waving rejected')
const slowCircle=new CircleGesture();let slowDetected
for(let i=0;i<=18;i++){const a=i/18*Math.PI*2;slowDetected??=slowCircle.add({x:.5+Math.cos(a)*.09,y:.3+Math.sin(a)*.09},1000+i*250)}
assert(slowDetected,'a coherent circle still works at four tracking frames per second')
const repeatedCircle=new CircleGesture();let repeatedDetected
for(let i=0;i<=350;i++){const a=i/350*Math.PI*2;for(let j=0;j<3;j++)repeatedDetected??=repeatedCircle.add({x:.5+Math.cos(a)*.09,y:.3+Math.sin(a)*.09},1000+i*16+j)}
assert(repeatedDetected,'repeated face/mask callbacks do not discard a slow hand circle')

const m=new ChristmasMagic(),events=[];m.onEvent=e=>events.push(e);m.reset()
let now=1000
m.input([hand(0,.5,.58,{open:true})],face,now);assert.equal(m.snow.target,.9)
m.input([hand(0,.5,.58,{open:true}),hand(1,.7,.5,{open:true})],face,now+=60);assert.equal(m.snow.target,2.15)
m.input([hand(0,.5,.58,{fist:true})],face,now+=60);assert.equal(m.snow.target,2.15,'a fist no longer turns off snowfall')
for(let i=0;i<35;i++)m.input([hand(0,.5+Math.sin(i*.5)*.05,.59)],face,now+=60)
assert(m.beard>.45,'repeated chin strokes grow a full beard')
m.input([hand(0,.5,.59)],face,now+=60);const before=m.beard;for(let i=0;i<12;i++)m.input([hand(0,.5,.59)],face,now+=60);assert.equal(m.beard,before,'stationary hands do not grow beard')
for(let i=0;i<=45;i++){const a=i/45*Math.PI*2;m.input([hand(0,.5+Math.cos(a)*.13,.19+Math.sin(a)*.13)],face,now+=60)}assert.equal(m.hat,1)
for(let i=0;i<=45;i++){const a=i/45*Math.PI*2;m.input([hand(0,.445+Math.cos(a)*.035,.395+Math.sin(a)*.035)],face,now+=60)}assert.equal(m.glasses,1)
for(let i=0;i<30;i++)m.input([hand(0,.5,.51)],face,now+=60);assert.equal(m.hoCount,0,'mouth and beard gestures never trigger HO')
m.input([],undefined,now+=60);assert.equal(m.snow.target,2.15,'snow persists with no hands or face')
m.clearInput();m.step(1.3,now+1300);assert.equal(m.hands.length,0);assert.equal(m.snow.target,2.15,'tracking timeout and resize do not stop started snow')
console.log('PASS Santa: persistent snowfall, silent beard/mouth, repeated chin strokes and accessory circles')

assert(m.santaComplete,'hat, glasses and a visible grown beard complete Santa')
m.reset();assert(!m.santaComplete,'reset clears Santa music completion')
console.log('PASS Santa completion and reset')

const mask=new PersonMask();mask.aspect=1;mask.videoAspect=1;mask.mirror=false
function silhouette(slope=0){const values=new Float32Array(128*128);for(let y=0;y<128;y++)for(let x=0;x<128;x++)values[y*128+x]=y/127>.5+slope*(x/127-.5)?1:0;mask.set(values,128,128,1000)}
silhouette();assert(mask.sample(.5,.7)>.9&&mask.sample(.5,.3)<.1);assert(mask.normal(.5,.5).y<-.9)
const snow=new Snowfall(mask,()=>.5);snow.aspect=1
const flake=()=>({x:.5,y:.49,vx:0,vy:.15,radius:.003,phase:0,rear:false,rest:false,age:0,normal:{x:0,y:-1}})
snow.flakes.push(flake());for(let i=0;i<20;i++){mask.time=1000+i*16;snow.step(.016,mask.time)}assert(snow.flakes[0].rest);assert(snow.landings>0);assert(snow.flakes[0].y<.51,'snow stays outside the human surface')
const deposited=snow.flakes[0];for(let i=0;i<400;i++){mask.time=1500+i*16;snow.step(.016,mask.time)}assert(!deposited.rest&&deposited.y>.51,'old deposits fall without instantly sticking to the same surface again')
snow.flakes=[{...flake(),rest:true}];mask.clear();snow.step(.016,9000);assert.equal(snow.flakes[0].rest,false,'moving away releases deposited snow')
silhouette(.6);snow.flakes=[flake()];for(let i=0;i<160;i++){mask.time=2000+i*16;snow.step(.016,mask.time)}assert(snow.flakes[0].x>.51,'gravity moves deposited snow down a sloped shoulder')
snow.flakes=[{...flake(),rear:true}];for(let i=0;i<20;i++){mask.time=5000+i*16;snow.step(.016,mask.time)}assert.equal(snow.flakes[0].rest,false,'rear snow remains behind person rather than colliding')
console.log('PASS human-mask snow: boundary collision, temporary accumulation, slope friction/gravity, release, front/back layers')

const tracker=new ChristmasTracker(),points=Array.from({length:21},()=>({x:.5,y:.65,z:0}));points[0]={x:.5,y:.8,z:0};points[9]={x:.5,y:.65,z:0}
for(const [j,tip]of [8,12,16,20].entries()){const x=.44+j*.04;points[tip-3]={x,y:.66,z:0};points[tip-2]={x,y:.57,z:0};points[tip]={x,y:.43,z:0}}
points[4]={x:.35,y:.6,z:0}
const tracked=tracker.update([{label:'Right',points}],[],1,1,true,1000);assert(tracked.hands[0].open);assert(Math.abs(tracked.hands[0].index.x-.56)<.001,'mirror is shared by render and hit testing')
const cropped=tracker.update([{label:'Right',points}],[],16/9,.5,true,2000);assert(cropped.hands[0].points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)))
const facePoints=Array.from({length:478},()=>({x:.5,y:.5,z:0}));facePoints[33]={x:.3,y:.4,z:0};facePoints[263]={x:.7,y:.4,z:0};facePoints[468]={x:.4,y:.4,z:0};facePoints[473]={x:.6,y:.4,z:0}
const centeredEyes=tracker.update([],facePoints,1,1,true,4000).face;assert(Math.abs(centeredEyes.eyeL.x-.4)<.001&&Math.abs(centeredEyes.eyeR.x-.6)<.001,'glasses use iris centers instead of outer eye corners')
console.log('PASS hand smoothing, open palm, mirror and portrait crop mapping')
