import assert from 'node:assert/strict'
import { ChristmasTracker } from '../src/christmas/tracking.ts'
import { ChristmasMagic } from '../src/christmas/model.ts'

function pose(kind){
  const points=Array.from({length:21},()=>({x:.5,y:.7,z:0}))
  points[0]={x:.5,y:.8,z:0}
  for(const[i,n]of[8,12,16,20].entries()){
    points[n-3]={x:.44+i*.04,y:.67,z:0};points[n-2]={x:.44+i*.04,y:.62,z:0};points[n]={x:.44+i*.04,y:.69,z:0}
  }
  points[1]={x:.43,y:.76,z:0};points[2]={x:.4,y:.72,z:0};points[3]={x:.43,y:.69,z:0};points[4]={x:.46,y:.7,z:0}
  if(kind==='thumb'){points[3]={x:.39,y:.59,z:0};points[4]={x:.38,y:.43,z:0}}
  if(kind==='sideThumb'){points[3]={x:.3,y:.72,z:0};points[4]={x:.2,y:.72,z:0}}
  if(['peace','point','open','middle'].includes(kind))for(const[n,x]of[[8,.39],[12,.54],[16,.59],[20,.64]]){
    if(kind==='peace'&&n>12||kind==='point'&&n!==8||kind==='middle'&&n!==12)continue
    points[n-2]={x,y:.55,z:0};points[n]={x,y:.39,z:0}
  }
  return points
}
const track=(kind,mirror=true,aspect=1)=>new ChristmasTracker().update([{label:'Left',points:pose(kind)}],[],1,aspect,mirror,1000).hands[0]
for(const mirror of[true,false])for(const aspect of[1,.47,16/9]){
  const thumb=track('thumb',mirror,aspect);assert(thumb.thumbsUp&&!thumb.cupped&&!thumb.peace&&!thumb.open)
  const peace=track('peace',mirror,aspect);assert(peace.peace&&!peace.thumbsUp&&!peace.cupped&&!peace.open)
  for(const kind of['fist','sideThumb','point','middle','open']){const h=track(kind,mirror,aspect);assert(!h.thumbsUp&&!h.peace,kind+' is not a magic gesture')}
}
console.log('PASS MediaPipe landmarks: thumbs-up vs fist/cup/point/side-thumb; V vs open/one finger; mirror and crop')

const thumb=track('thumb'),neutral=track('fist'),peace=track('peace'),m=new ChristmasMagic(),events=[]
m.onEvent=e=>events.push(e);m.reset();let t=1000
m.input([thumb],undefined,t);m.input([thumb],undefined,t+=80);assert.equal(m.hoCount,0,'a brief candidate does not fire')
m.input([neutral],undefined,t+=60)
for(let i=0;i<45;i++)m.input([thumb],undefined,t+=60)
assert.equal(m.hoCount,1,'held thumb fires once, without requiring face tracking')
assert.equal(m.snowballs.grips.get(thumb.id)?.held,false,'thumbs-up cannot create a snowball')
m.clearInput();m.input([],undefined,t+=2000)
for(let i=0;i<8;i++)m.input([thumb],undefined,t+=60)
assert.equal(m.hoCount,1,'occlusion cannot re-arm a still-held thumb')
for(let i=0;i<5;i++)m.input([neutral],undefined,t+=60)
for(let i=0;i<8;i++)m.input([thumb,{...thumb,id:1}],undefined,t+=60)
assert.equal(m.hoCount,2,'visible release re-arms; two thumbs fire only one sound')
for(let i=0;i<8;i++)m.input([peace],undefined,t+=60)
assert(m.tree);assert.equal(m.hoCount,2);assert.equal(m.snow.target,0,'V does not start snow')
assert(![...m.snowballs.grips.values()].some(g=>g.held),'V does not create a ball')
assert.equal(events.filter(e=>e==='magic').length,1)
for(let i=0;i<20;i++)m.input([peace],undefined,t+=60)
m.clearInput();m.step(.25,t+=2000);assert(m.tree,'tree stays after V ends and tracking disappears')
assert.equal(events.filter(e=>e==='magic').length,1,'held V does not regenerate the tree')
m.input([{...neutral,open:true}],undefined,t+=60);assert.equal(m.snow.target,.9)
m.input([],undefined,t+=60);m.step(.25,t+=2000);assert.equal(m.snow.target,.9)
m.reset();assert(!m.tree&&m.snow.target===0&&m.hoCount===0,'reset clears Santa effects')
console.log('PASS debounced HO, release/cooldown, silent beard/mouth, latched V tree and snowfall, reset')

// Regression: a throwing hand can transiently be labelled thumbs-up while opening.
const throwing=new ChristmasMagic();let ts=1000
const cup={...neutral,cupped:true,thumbsUp:false,open:false,indexExtended:false,size:.08}
for(let i=0;i<7;i++)throwing.input([cup],undefined,ts+=60)
assert(throwing.snowballs.grips.get(cup.id).held)
throwing.input([{...cup,size:.09}],undefined,ts+=60)
throwing.input([{...thumb,size:.117}],undefined,ts+=60)
throwing.input([{...thumb,thumbsUp:false,open:true,indexExtended:true,size:.12}],undefined,ts+=60)
assert.equal(throwing.snowballs.throws,1,'an ambiguous transitional thumb does not prevent the throw')
for(let i=0;i<40;i++)throwing.input([thumb],undefined,ts+=60)
assert.equal(throwing.hoCount,0,'no HO during a throw or delayed while its ambiguous thumb stays held')
for(let i=0;i<5;i++)throwing.input([neutral],undefined,ts+=60)
for(let i=0;i<8;i++)throwing.input([thumb],undefined,ts+=60)
assert.equal(throwing.hoCount,1,'a new deliberate stationary thumb still plays HO after throwing')
const moving=new ChristmasMagic();let mt=1000
for(let i=0;i<20;i++)moving.input([{...thumb,palm:{x:i*.05,y:.5}}],undefined,mt+=60)
assert.equal(moving.hoCount,0,'a fast moving thumb-shaped hand is not an intentional HO')
for(let i=0;i<12;i++)moving.input([thumb],undefined,mt+=60)
assert.equal(moving.hoCount,1,'stationary intentional thumb remains usable')
console.log('PASS throw/HO arbitration: transitional thumbs suppressed, no delayed HO, deliberate thumbs preserved')
const briefCurl=new ChristmasMagic();briefCurl.input([cup],undefined,1000)
for(let i=0;i<12;i++)briefCurl.input([thumb],undefined,1060+i*60)
assert.equal(briefCurl.hoCount,1,'a brief curl before a deliberate thumb is not treated as holding a snowball')

const swapped=new ChristmasMagic();let st=1000
for(let i=0;i<7;i++)swapped.input([cup],undefined,st+=60)
for(let i=0;i<40;i++)swapped.input([{...thumb,id:1}],undefined,st+=60)
assert.equal(swapped.hoCount,0,'handedness/identity changes during a snowball action cannot bypass HO suppression')
