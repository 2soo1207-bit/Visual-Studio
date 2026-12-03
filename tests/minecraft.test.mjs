import assert from 'node:assert/strict'
import { MinecraftGame,swingPose,SWING_MS,HURT_MS } from '../src/minecraft/model.ts'
import { extrudeSprite } from '../src/minecraft/geometry.ts'

const near=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} != ${b}`)
assert.equal(SWING_MS,300);assert.equal(HURT_MS,500)
const rest=swingPose(0),end=swingPose(1),peak=swingPose(.25)
for(const key of Object.keys(rest))near(rest[key],end[key])
near(peak.pitch,-80);near(peak.roll,-20);near(peak.x,.16);near(peak.y,-.52)
assert(swingPose(.04).pitch<-45,'the early swing follows the square-root curve, not a linear tween')
console.log('PASS vanilla swing duration, ordered rotation parameters, nonlinear attack arc and return to rest')

const g=new MinecraftGame();g.mask.aspect=4/3;g.mask.videoAspect=4/3;g.mask.mirror=true
const mask=(present,time)=>{const data=new Float32Array(128*96);for(let y=0;y<96;y++)for(let x=0;x<128;x++)data[y*128+x]=present&&x>40&&x<88&&y>15&&y<85?1:0;g.mask.set(data,128,96,time)}
mask(true,1000);assert(g.targeting(1000))
assert.deepEqual(g.attack(1000),{swung:true,hit:true});assert.equal(g.swings,1);assert.equal(g.hits,1);assert.equal(g.hurtAmount(1499),1);assert.equal(g.hurtAmount(1500),0)
assert.deepEqual(g.attack(1100),{swung:false,hit:false},'early duplicate pointer events do not restart the animation')
assert.deepEqual(g.attack(1150),{swung:true,hit:true},'a half-complete swing may restart as in vanilla')
assert.equal(g.hits,2);assert(!g.targeting(1651),'stale person masks never hit')
assert.deepEqual(g.attack(1700),{swung:true,hit:false})
mask(false,2000);mask(false,2040);mask(false,2080);assert(!g.targeting(2080));assert.deepEqual(g.attack(2080),{swung:true,hit:false})
g.select(1);assert(!g.armed);assert.deepEqual(g.attack(2500),{swung:false,hit:false});g.select(-1);assert.equal(g.selected,1)
g.select(0);g.inventory=true;assert.deepEqual(g.attack(2500),{swung:false,hit:false});g.clear();assert.equal(g.mask.width,0);assert.equal(g.hurtAmount(2500),0);assert(!g.inventory)
console.log('PASS centered person raycast, mask freshness, repeated attacks, exact hurt lifetime, empty slots and inventory attack blocking')

// A one-pixel cuboid has 2 front/back faces and 4 side faces; adjacent pixels
// share an edge, so no hidden internal wall may be emitted between them.
const single=extrudeSprite(new Uint8ClampedArray([0,255,255,255]),1,1)
assert.equal(single.opaque,1);assert.equal(single.edges,4);assert.equal(single.indices.length,36)
near(Math.max(...single.positions.filter((_,i)=>i%3===2))-Math.min(...single.positions.filter((_,i)=>i%3===2)),1/16)
const pair=extrudeSprite(new Uint8ClampedArray([0,255,255,255,0,255,255,255]),2,1)
assert.equal(pair.opaque,2);assert.equal(pair.edges,6);assert.equal(pair.indices.length,48)
const hole=extrudeSprite(new Uint8ClampedArray([0,255,255,255,0,0,0,0,0,255,255,255]),3,1)
assert.equal(hole.edges,8,'disconnected opaque boundaries retain their side faces')
for(const mesh of [single,pair,hole]){assert(mesh.positions.every(Number.isFinite));assert(mesh.indices.every(i=>i>=0&&i<mesh.positions.length/3));assert.equal(mesh.uvs.length/2,mesh.positions.length/3)}
console.log('PASS actual one-pixel 3D thickness, opaque-edge extrusion, no shared interior walls and valid indexed geometry')

// Non-central asymmetric masks catch mirror/crop errors that a central person hides.
const a=new MinecraftGame();a.mask.aspect=.5;a.mask.videoAspect=16/9;a.mask.mirror=true
const asymmetric=new Float32Array(160*90);for(let y=0;y<90;y++)for(let x=0;x<160;x++)asymmetric[y*160+x]=x>80?1:0
a.mask.set(asymmetric,160,90,1000);assert(a.mask.sample(.05,.5)>.9);assert(a.mask.sample(.45,.5)<.1)
console.log('PASS portrait cover cropping and mirrored asymmetric person mask coordinates')

const {cutoutAtCenter,sameTarget,loadCollection,COLLECTION_KEY,HITS_TO_COLLECT,COLLECTION_LIMIT}=await import('../src/minecraft/collection.ts')
const {cameraConstraints}=await import('../src/minecraft/camera.ts')
const makeTarget=(color=64,kind='object',time=1000)=>{
  const w=80,h=60,data=new Float32Array(w*h),pixels=new Uint8ClampedArray(w*h*4)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    // A second disconnected foreground must not be included in the item.
    data[y*w+x]=(x>25&&x<55&&y>10&&y<52)||(x<8&&y<8)?1:0
    pixels.set([color,32,200,255],(y*w+x)*4)
  }
  return cutoutAtCenter(data,w,h,pixels,kind,time)
}
const target=makeTarget();assert(target);assert.equal(target.mask[0],0);assert.equal(target.mask[30*80+40],1);assert.deepEqual(target.bounds,{x:26,y:11,width:29,height:41})
const blank=new Float32Array(80*60),solid=new Float32Array(80*60).fill(1),pixels=new Uint8ClampedArray(80*60*4)
assert.equal(cutoutAtCenter(blank,80,60,pixels,'object',1000),undefined)
assert.equal(cutoutAtCenter(solid,80,60,pixels,'object',1000),undefined,'full-frame walls are not collectable')
assert(sameTarget(target,makeTarget(65,'object',1200)));assert(!sameTarget(target,makeTarget(224,'object',1200)));assert(!sameTarget(target,makeTarget(64,'person',1200)));assert(!sameTarget(target,makeTarget(64,'object',4100)))
console.log('PASS connected target cutouts, background rejection, visual target continuity and target switching')

const c=new MinecraftGame();c.object=target
for(let i=0;i<4;i++){assert(c.attack(1000+i*160).hit);assert.equal(c.pendingCapture,undefined);assert.equal(c.aimedHits(1000+i*160),i+1)}
assert(c.attack(1640).hit);assert.equal(c.pendingCapture,target);assert.equal(c.targetHits,0)
c.pendingCapture=undefined
assert(c.attack(1800).hit);assert.equal(c.targetHits,1,'subsequent collections require five new hits')
c.object=makeTarget(224,'object',1900);assert(c.attack(1960).hit);assert.equal(c.targetHits,1,'different objects cannot share accumulated damage')
c.object=undefined;assert(!c.attack(2120).hit)
c.object=makeTarget(224,'object',5200);assert(c.attack(5200).hit);assert.equal(c.targetHits,1,'long gaps reset progress')
c.inventory=true;assert(!c.attack(5400).swung);c.inventory=false;c.select(1);assert(!c.attack(5400).swung)
const item={id:'one',name:'사물 1',kind:'object',image:'data:image/webp;base64,AAAA',created:123}
assert(c.addItem(item));c.clear();assert.equal(c.items.length,1,'camera stop/flip never clears the collection')
for(let i=1;i<COLLECTION_LIMIT;i++)assert(c.addItem({...item,id:String(i)}));assert(!c.addItem({...item,id:'overflow'}));assert.equal(c.items.length,35)
c.removeItem('one');assert.equal(c.items.length,34);assert.equal(HITS_TO_COLLECT,5)
assert.deepEqual(loadCollection({getItem:key=>key===COLLECTION_KEY?JSON.stringify([item]):null}),[item])
assert.deepEqual(loadCollection({getItem:()=>'{broken'}),[]);assert.deepEqual(loadCollection({getItem:()=>{throw Error('disabled')}}),[])
assert.deepEqual(loadCollection({getItem:()=>JSON.stringify([{...item,image:'https://external.invalid/x.png'},{...item,kind:'bad'},null])}),[])
assert.equal(loadCollection({getItem:()=>JSON.stringify(Array(50).fill(item))}).length,35)
assert.deepEqual(cameraConstraints('environment').video.facingMode,{ideal:'environment'});assert.deepEqual(cameraConstraints('user').video.facingMode,{ideal:'user'});assert.equal(cameraConstraints('environment').audio,false)
console.log('PASS exactly five hits per target, independent new sequences, cooldown, storage limit, persistence validation and camera constraints')
