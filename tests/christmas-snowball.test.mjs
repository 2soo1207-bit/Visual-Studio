import assert from 'node:assert/strict'
import { SnowballField } from '../src/christmas/snowball.ts'
import { ChristmasTracker } from '../src/christmas/tracking.ts'
import { ChristmasMagic } from '../src/christmas/model.ts'
import { Snowfall } from '../src/christmas/snow.ts'

const cup=(id=0,size=.08,x=.3,y=.5)=>({id,size,span:size,palm:{x,y},cupped:true,indexExtended:false,open:false,fist:true,pinch:.6,index:{x,y},thumb:{x:x+.03,y},points:[]})
const release=(id=0,size=.117,x=.3,y=.5)=>({...cup(id,size,x,y),open:true,cupped:false,indexExtended:true,fist:false})
const field=new SnowballField();field.aspect=1
for(let i=0;i<12;i++)field.input([cup()],1000+i*60)
assert(field.grips.get(0).held);assert.equal(field.throws,0,'holding alone cannot throw')
for(let i=0;i<15;i++)field.input([cup(0,.08+i*.0007,.3+i*.025)],2000+i*60)
assert.equal(field.throws,0,'fast sideways travel without perspective expansion cannot throw')
for(let i=0;i<35;i++)field.input([cup(0,.09+i*.0008)],3000+i*60)
assert.equal(field.throws,0,'gradual movement toward the camera cannot throw')

function ready(f,ids,now){for(let i=0;i<7;i++)f.input(ids.map(id=>cup(id,.08,.3+id*.35)),now+i*60);return now+360}
const t=ready(field,[0],6000)
field.input([cup(0,.09)],t+60);field.input([cup(0,.117,.31,.48)],t+120)
assert.equal(field.throws,0,'a fast push while closed must wait for release');field.input([release(0,.12,.31,.48)],t+180)
assert.equal(field.throws,1);assert.equal(field.flights.length,1);assert(!field.grips.get(0).armed)
for(let i=0;i<15;i++)field.input([cup(0,.13+i*.02)],t+180+i*60)
assert.equal(field.throws,1,'another push while still cupped cannot fire again')
field.input([{...cup(),open:true,cupped:false,fist:false}],8000);assert(field.grips.get(0).armed)
const t2=ready(field,[0],8100);field.input([cup(0,.09)],t2+60);field.input([cup(0,.117)],t2+120);field.input([release()],t2+180);assert.equal(field.throws,2)
const noPush=new SnowballField();const np=ready(noPush,[0],1000);noPush.input([release(0,.08)],np+60);assert.equal(noPush.throws,0,'opening a stationary hand cannot throw')
const stalePush=new SnowballField();const sp=ready(stalePush,[0],1000);stalePush.input([cup(0,.09)],sp+60);stalePush.input([cup(0,.117)],sp+120);for(let i=0;i<8;i++)stalePush.input([cup(0,.117)],sp+180+i*60);stalePush.input([release()],sp+720);assert.equal(stalePush.throws,0,'opening long after a push is not a throw')
const pointing=new SnowballField();for(let i=0;i<10;i++)pointing.input([{...cup(),indexExtended:true}],1000+i*60);assert(!pointing.grips.get(0).held,'an extended index cannot create a ball even if other fingers curl')
const rp=ready(pointing,[0],2000);pointing.input([{...cup(),cupped:false,indexExtended:true}],rp+60);assert(!pointing.grips.get(0).held,'the held ball disappears immediately when the index extends')
const partial=new SnowballField();const pt=ready(partial,[0],1000);partial.input([cup(0,.09)],pt+60);partial.input([cup(0,.117)],pt+120);partial.input([{...cup(0,.12),indexExtended:true,cupped:false}],pt+160);partial.input([release(0,.12)],pt+220);assert.equal(partial.throws,1,'partial unfolding can precede the full open release')
console.log('PASS cup → fast forward push → open release; slow/stationary/stale/pointing rejected')

const both=new SnowballField();both.aspect=1;let impacts=0;both.onImpact=()=>impacts++
const t3=ready(both,[0,1],1000)
both.input([cup(0,.09),cup(1,.09,.65)],t3+60);both.input([cup(1,.117,.65),cup(0,.117)],t3+120)
assert.equal(both.throws,0);both.input([release(1,.12,.65),release(0,.12)],t3+180)
assert.equal(both.throws,2);assert.equal(both.flights.length,2,'hand array order cannot merge the two grips')
for(let i=0;i<6;i++)both.step(.1,t3+200+i*100)
assert.equal(impacts,2);assert.equal(both.hits,2);assert.equal(both.splats.length,2);assert(both.dust.length>30)
const y=both.splats[0].point.y;for(let i=0;i<20;i++)both.step(.1,t3+1000+i*100)
assert(both.splats[0].point.y>y,'lens snow drips down with gravity');assert.equal(impacts,2,'a flight impacts once')
for(let i=0;i<60;i++)both.step(.1,t3+4000+i*100)
assert.equal(both.splats.length,0);assert.equal(both.dust.length,0)
both.reset();assert.equal(both.throws,0);assert.equal(both.grips.size,0)
console.log('PASS independent hands, one impact per projectile, powder, drips and melt cleanup')

const occluded=new SnowballField();ready(occluded,[0],1000);occluded.input([cup(0,.17)],3000)
assert.equal(occluded.throws,0,'a newly reacquired large hand must not launch a stale ball')
assert(!occluded.grips.get(0).held)
const points=Array.from({length:21},()=>({x:.5,y:.68,z:0}));points[0]={x:.5,y:.8,z:0};points[9]={x:.5,y:.65,z:0};points[5]={x:.44,y:.67,z:0};points[17]={x:.56,y:.68,z:0};points[4]={x:.38,y:.71,z:0}
for(const [i,n]of [8,12,16,20].entries()){points[n-2]={x:.44+i*.04,y:.62,z:0};points[n]={x:.44+i*.04,y:.69,z:0}}
const tracker=new ChristmasTracker();const hand=tracker.update([{label:'Left',points}],[],1,1,true,1000).hands[0]
assert(hand.cupped&&!hand.open&&hand.size>.05,'curled landmarks provide a cup and projective hand size')
const pointingPoints=points.map(p=>({...p}));pointingPoints[6]={x:.44,y:.55,z:0};pointingPoints[8]={x:.44,y:.4,z:0};
const straight=new ChristmasTracker().update([{label:'Left',points:pointingPoints}],[],1,1,true,1000).hands[0];assert(straight.indexExtended&&!straight.cupped,'pointing landmarks are never classified as a cup')
const towardCamera=points.map(p=>({...p}));towardCamera[5]={x:.44,y:.66,z:0};towardCamera[6]={x:.44,y:.65,z:-.07};towardCamera[8]={x:.44,y:.65,z:-.19};
const foreshortened=new ChristmasTracker().update([{label:'Left',points:towardCamera}],[],1,1,true,1000).hands[0];assert(foreshortened.indexExtended&&!foreshortened.cupped,'depth rejects a straight index aimed toward the camera')
const game=new ChristmasMagic();game.reset();for(let i=0;i<6;i++)game.input([hand],undefined,1000+i*60)
assert.equal(game.snow.target,0,'cupping never triggers open-palm snowfall');assert(game.snowballs.grips.get(hand.id).held)
game.reset();assert.equal(game.snowballs.grips.size,0,'reset clears held snowballs')
console.log('PASS MediaPipe cup classification, tracking loss and isolation from snowfall')

const snow=new Snowfall(undefined,()=>.5);snow.aspect=1;snow.target=2.15
for(let i=0;i<60;i++)snow.step(1/60,1000+i*1000/60)
assert(snow.flakes.length>170,'two palms spawn dense snow in the first second')
assert(snow.flakes.some(f=>f.y>.15),'snow reaches the user substantially faster')
assert(snow.flakes.length<=1600)
console.log('PASS denser, faster snowfall with bounded particle count')
