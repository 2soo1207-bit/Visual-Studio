import assert from 'node:assert/strict'
import { MouthTracker,OPEN_RATIO,CLOSE_RATIO,insideMouth } from '../src/human-pacman/tracking.ts'
import { HumanPacmanGame,ROUND_SECONDS,FOOD_POINTS } from '../src/human-pacman/model.ts'
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} != ${b}`)
function face(gap=.002,scale=1,dx=0,dy=0){
  const p=Array.from({length:478},()=>({x:.5,y:.5,z:0}))
  const set=(i,x,y)=>p[i]={x:.5+(x-.5)*scale+dx,y:.5+(y-.5)*scale+dy,z:0}
  set(234,.3,.5);set(454,.7,.5);set(10,.5,.22);set(152,.5,.78)
  set(78,.43,.57);set(308,.57,.57);set(13,.5,.57-gap/2);set(14,.5,.57+gap/2);set(1,.15,.1)
  return p
}
assert(OPEN_RATIO>CLOSE_RATIO)
const tracker=new MouthTracker()
let pose=tracker.update(face(),1,1,0);assert(pose.confirmedClosed);near(pose.x,.5);near(pose.y,.57)
pose=tracker.update(face(.04),1,1,40);assert(!pose.open,'a single noisy sample cannot open the mouth')
pose=tracker.update(face(.04),1,1,80);assert(pose.open);assert.equal(pose.edge,'opened')
for(const t of [120,160,200]){pose=tracker.update(face(.016),1,1,t);assert(pose.open,'hysteresis holds an open mouth between thresholds')}
for(const t of [240,280,320])pose=tracker.update(face(),1,1,t)
assert(!pose.open);assert(pose.confirmedClosed)
const small=new MouthTracker().update(face(.04,.5),1,1,0),large=new MouthTracker().update(face(.04,1.4),1,1,0);near(small.ratio,large.ratio)
const mirror=new MouthTracker().update(face(.002,1,.12),1,1,0);near(mirror.x,.38)
const portrait=new MouthTracker().update(face(.002,1,.05),16/9,.5,0);assert(portrait.x<.25,'mirrored cover crop has the same horizontal direction as the camera')
assert.equal(tracker.update([],1,1,500),undefined);assert.equal(tracker.pose,undefined)
console.log('PASS real inner-lip location, face-normalized aperture, hysteresis/debounce, mirror/crop mapping and tracking reset')

const mouth=(time,open=false,edge=null)=>({x:.5,y:.55,rx:.06,ry:open?.026:.002,angle:0,ratio:open?.1:.005,open,edge,confirmedClosed:!open,time,lips:[]})
const food=(id=1,kind='dot',x=.5,y=.55)=>({id,kind,x,y,r:.012,vx:0,vy:0,phase:0,age:0,captured:false})
const g=new HumanPacmanGame(()=>.4);g.start(0);g.foods=[food()]
g.observe(mouth(0),0);g.step(16);assert.equal(g.pending,undefined);assert.equal(g.score,0)
g.observe(mouth(40,true,'opened'),40);assert(g.pending);assert.equal(g.score,0,'entry into an open mouth does not score before closure');g.step(80);assert(g.pending.age>0)
g.observe(mouth(120,false,'closed'),120);assert.equal(g.score,10);assert.equal(g.combo,1);assert.equal(g.pending,undefined)
// A fresh close after the preceding bite must not award again.
g.observe(mouth(160,false,null),160);assert.equal(g.score,10)
g.foods=[food(2,'jelly')];g.observe(mouth(200,true,'opened'),200);g.observe(mouth(240,false,'closed'),240);assert.equal(g.score,60);assert.equal(g.combo,2)
g.foods=[food(3,'cherry')];g.observe(mouth(280,true,'opened'),280);g.observe(mouth(320,false,'closed'),320);assert.equal(g.combo,3)
g.foods=[food(4,'jelly')];g.observe(mouth(360,true,'opened'),360);g.observe(mouth(400,false,'closed'),400);assert.equal(g.combo,4);assert.equal(g.score,153,'fourth bite receives the 1.25x combo multiplier')
g.foods=[food(5,'ghost')];g.observe(mouth(440,true,'opened'),440);assert.equal(g.score,153);g.observe(mouth(480,false,'closed'),480);assert.equal(g.score,93);assert.equal(g.combo,0);assert(g.events.includes('ghost'))
assert(!insideMouth({x:.1,y:.1,r:.01},mouth(0,true)),'a nose/face-center substitute cannot collect')
assert(!insideMouth(food(),mouth(0,false)))
const rotated={...mouth(0,true),angle:Math.PI/2};assert(insideMouth({x:.5,y:.595,r:.001},rotated));assert(!insideMouth({x:.545,y:.55,r:.001},rotated))
console.log('PASS close-only rejection, mandatory open→capture→close, exactly one reward, food values, combos, ghost penalty and rotated mouth collision')

const held=new HumanPacmanGame(()=>.4);held.start(0);held.foods=[food()];held.observe(mouth(0),0);held.observe(mouth(40,true,'opened'),40)
for(let t=50;t<=3000;t+=50){held.observe(mouth(t,true),t);held.step(t)}
assert.equal(held.score,0);assert(held.pending,'holding open retains exactly one unconfirmed bite');assert.equal(held.foods[0].captured,true)
held.foods.push(food(99));held.observe(mouth(3100,true),3100);assert.equal(held.pending.food.id,1,'the same open cycle cannot vacuum up a second item')
held.observe(mouth(3140,false,'closed'),3140);assert.equal(held.score,10,'only closure confirms even a long-held bite');held.foods=[food(2)];held.observe(mouth(3180,true,'opened'),3180);assert(held.pending)
held.loseFace();assert.equal(held.pending,undefined);const elapsed=held.elapsed;held.step(15000);assert.equal(held.elapsed,elapsed)
held.observe(mouth(15100,true),15100);held.observe(mouth(15140,false,'closed'),15140);assert.equal(held.score,10,'reacquisition cannot turn a lost pending bite into a score')
held.foods=[food(3)];held.observe(mouth(15180,true,'opened'),15180);held.observe(mouth(15220,false,'closed'),15220);assert.equal(held.score,20)
held.step(15260);const resumed=held.elapsed;assert(resumed-elapsed<.2,'the hidden/lost duration is not charged on resume')
held.step(16000);assert(held.paused,'a stale landmark sample pauses without an explicit empty result');assert.equal(held.elapsed,resumed)
console.log('PASS no auto-eating with a held-open mouth, lost-face cancellation, close-to-rearm, exact paused clock and stale-face pause')

const round=new HumanPacmanGame(()=>.3);round.start(1000);round.observe(mouth(1000),1000);round.score=120;round.step(1100);near(round.elapsed,.1)
round.suspend(true,1100);round.step(10000);near(round.elapsed,.1);round.suspend(false,10000);round.observe(mouth(10000),10000);round.step(10100);near(round.elapsed,.2)
for(let time=10200;time<=70100;time+=100){round.observe(mouth(time),time);round.step(time)}assert.equal(round.phase,'over');assert.equal(round.remaining,0);assert.equal(round.best,120);assert.equal(round.elapsed,ROUND_SECONDS);assert(round.events.includes('over'));assert(round.speed>2)
round.start(71000);assert.equal(round.score,0);assert.equal(round.combo,0);assert.equal(round.remaining,60);assert.equal(round.best,120);assert.equal(round.foods.length,12)
assert.equal(FOOD_POINTS.ghost,-60)
console.log('PASS 60-second active round, suspension/resume, rising speed, final/best score and clean replay')

const late=new HumanPacmanGame(()=>.4);late.start(0);late.foods=[food()];late.observe(mouth(0),0);late.observe(mouth(40,true,'opened'),40);assert(late.pending)
late.observe(mouth(5000,false,'closed'),5000);assert.equal(late.score,0);assert.equal(late.pending,undefined,'a late incoming result cannot bypass a tracking gap')
late.foods=[food(2)];late.observe(mouth(5040,true,'opened'),5040);assert(late.pending);late.elapsed=59.99
late.observe(mouth(5080,false,'closed'),5080);assert.equal(late.phase,'over');assert.equal(late.score,0,'closing after the deadline cannot score before the next animation frame')
const orientation=new HumanPacmanGame();orientation.aspect=1;orientation.foods=[food(1,'dot',.4),food(2,'dot',.8)];orientation.resize(.5);near(orientation.foods[0].x,.2);near(orientation.foods[1].x,.4)
console.log('PASS delayed-result rearming, exact scoring deadline and proportional orientation resize')
