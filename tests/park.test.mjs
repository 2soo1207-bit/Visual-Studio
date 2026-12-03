import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { ParkWorld } from '../server/park-world.mjs'
import { parkMiddleware } from '../server/park-server.mjs'
import { SHOP, CUP_MAX_SPEED, parkLighting, RIDES, movePlayer, rideSeatPose, validNickname } from '../src/park/shared.ts'

assert.equal(validNickname('  나비  '), '나비')
assert.equal(validNickname(''), null);assert.equal(validNickname('가'.repeat(13)), null)
let now=1000,seed=14
const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296}
const world=new ParkWorld({clock:()=>now,random})
const a=world.join('토끼'),b=world.join('고양이')
assert.equal(world.session(a.token).player.outfit.accessory,-1,'no gift on arrival')
world.command(a.token,{type:'chat',text:'안녕하세요 <b>친구</b>',nickname:'위조',playerId:'npc-0'})
assert.equal(world.snapshot().messages[0].nickname,'토끼');assert.equal(world.snapshot().messages[0].playerId,a.id)
assert.throws(()=>world.command('npc-0',{type:'chat',text:'안녕'}),/다시/)
assert.throws(()=>world.command(a.token,{type:'chat',text:'가'.repeat(121)}),/120/)
assert.throws(()=>world.command(a.token,{type:'chat',text:'다시'}),/잠시/)
now+=1000
const boundary=Date.parse('2026-11-06T12:00:00+09:00')
assert.notEqual(parkLighting(boundary-1).night,parkLighting(boundary).night)
assert.equal(parkLighting(boundary).nextChange,boundary+3*60*60*1000)
assert.equal(parkLighting(boundary).night,parkLighting(boundary+6*60*60*1000).night)
for(let seat=0;seat<8;seat++){
 const pose=rideSeatPose('viking',seat,0)
 assert(Math.sin(pose.yaw)*-pose.x>0,'every rider looks toward the longitudinal center')
}

assert.notEqual(a.id,b.id);assert.notEqual(a.token,b.token)
assert.notDeepEqual(world.session(a.token).player.outfit,world.session(b.token).player.outfit,'different randomized outfits')
const player=world.session(a.token).player,initial={x:player.x,z:player.z}
assert.throws(()=>world.command(a.token,{type:'snack',item:'churros'}),/입구/)
Object.assign(player,SHOP.entrance)
assert.throws(()=>world.command(a.token,{type:'snack',item:'bad'}),/골라/)
world.command(a.token,{type:'snack',item:'churros'});assert.equal(player.outfit.accessory,0)
world.command(a.token,{type:'snack',item:'cotton'});assert.equal(player.outfit.accessory,1)
Object.assign(player,initial)
assert.throws(()=>world.command(a.token,{type:'spin'}),/탑승/)

world.command(a.token,{type:'move',x:1,z:1,seq:2});world.tick(.1)
assert(Math.abs(Math.hypot(player.x-initial.x,player.z-initial.z)-.41)<1e-8,'normalized movement')
world.command(a.token,{type:'move',x:0,z:0,seq:3});world.command(a.token,{type:'move',x:-1,z:0,seq:1});assert.equal(world.session(a.token).input.x,0,'out-of-order input ignored')
assert.throws(()=>world.command(a.token,{type:'board',ride:'carousel'}),/입구/)
for(const ride of RIDES){
  Object.assign(player,ride.boarding)
  world.command(a.token,{type:'board',ride:ride.id})
  const second=world.session(b.token).player;Object.assign(second,ride.boarding)
  world.command(b.token,{type:'board',ride:ride.id})
  assert.equal(player.ride,ride.id);assert.notEqual(player.seat,second.seat,'unique simultaneous seats')
  const before={x:player.x,z:player.z};movePlayer(player,{x:1,z:1},1);assert.deepEqual({x:player.x,z:player.z},before,'riding locks walking')
  assert.deepEqual(rideSeatPose(ride.id,0,12345),rideSeatPose(ride.id,0,12345),'synchronized phases')
  for(const token of[a.token,b.token])world.command(token,{type:'leaveRide'})
  assert.equal(player.ride,null)
}
const npcStart=world.snapshot().npcs.map(p=>({x:p.x,z:p.z}))
for(let i=0;i<10;i++){now+=100;world.tick(.1)}
assert(world.snapshot().npcs.some((p,i)=>p.x!==npcStart[i].x||p.z!==npcStart[i].z),'NPCs walk independently')
assert(world.snapshot().npcs.some(p=>p.ride),'NPCs ride attractions')
assert.equal(world.snapshot().npcs.filter(p=>p.activity==='sit').length,1)
assert.equal(world.snapshot().npcs.filter(p=>p.activity==='watch').length,1);assert(world.snapshot().npcs.filter(p=>p.moving).length>=3,'four active walkers')
Object.assign(player,RIDES[2].boarding);world.command(a.token,{type:'board',ride:'cups'})
for(let i=0;i<20;i++){now+=100;world.command(a.token,{type:'move',x:0,z:0,boost:true});world.tick(.1)}
assert.equal(world.cups.spins[0].speed,1.15,'holding old boost input does not accelerate')
world.command(a.token,{type:'spin'});const oneTap=world.cups.spins[0].speed
world.command(a.token,{type:'spin'});assert.equal(world.cups.spins[0].speed,oneTap,'duplicate or impossibly fast taps ignored')
for(let i=0;i<40;i++){now+=100;world.command(a.token,{type:'spin'});world.tick(.1)}
assert(world.cups.spins[0].speed>16&&world.cups.spins[0].speed<=CUP_MAX_SPEED,'rapid taps reach much higher speed')
const orbitBefore=world.cups.orbit;now+=100;world.tick(.1)
assert(Math.abs((world.cups.orbit-orbitBefore+Math.PI*2)%(Math.PI*2)-.05)<1e-8,'shared platform remains at normal speed')
assert(world.cups.spins.slice(1).every(c=>c.speed===1.15),'other cups do not accelerate')
const second=world.session(b.token).player;Object.assign(second,{ride:'cups',seat:3})
const original=world.cups.spins[0].speed;world.command(b.token,{type:'spin'})
assert(world.cups.spins[1].speed>1.15);assert.equal(world.cups.spins[0].speed,original,'another cup uses its own speed')
world.command(b.token,{type:'leaveRide'})
for(let i=0;i<80;i++){now+=100;world.command(a.token,{type:'move',x:0,z:0});world.tick(.1)}
assert(world.cups.spins[0].speed<1.2,'stopping taps restores speed')
world.command(a.token,{type:'leaveRide'})
const carousel=RIDES[0],occupants=[]
for(let i=0;i<carousel.seats;i++){const joined=world.join('탑승'+i);Object.assign(world.session(joined.token).player,carousel.boarding);world.command(joined.token,{type:'board',ride:carousel.id});occupants.push(joined.token)}
Object.assign(player,carousel.boarding);assert.throws(()=>world.command(a.token,{type:'board',ride:carousel.id}),/빈자리/)
world.leave(occupants[0]);world.command(a.token,{type:'board',ride:carousel.id});assert.equal(player.seat,0,'departing rider frees seat')
world.command(a.token,{type:'leaveRide'});Object.assign(player,{x:15.3,z:13.1});world.command(a.token,{type:'move',x:1,z:1,seq:5});world.tick(.1);assert(player.x<=15.4&&player.z<=13.2,'map bounds')
const stopped=player.x;now+=600;world.tick(.1);assert.equal(player.x,stopped,'stale input cannot keep walking')
now+=16000;world.tick(.1);assert.equal(world.sessions.size,0,'disconnected visitors expire')
console.log('PASS world: nickname, random outfits, movement, bounds, input ordering, all rides, capacity, shared phases, departure cleanup')

const park=parkMiddleware(),server=createServer((req,res)=>park.middleware(req,res,()=>{res.writeHead(404);res.end()}))
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base=`http://127.0.0.1:${server.address().port}`
const controllers=[]
async function post(path,data,token){return fetch(base+'/api/park/'+path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(data)})}
async function stream(token){
  const abort=new AbortController();controllers.push(abort)
  const response=await fetch(base+'/api/park/events?token='+token,{signal:abort.signal})
  assert.equal(response.status,200);const reader=response.body.getReader();let buffered=''
  return async()=>{for(;;){const at=buffered.indexOf('\n\n');if(at>=0){const frame=buffered.slice(0,at);buffered=buffered.slice(at+2);if(frame.startsWith('data: '))return JSON.parse(frame.slice(6))}const {value,done}=await reader.read();if(done)throw Error('stream ended');buffered+=new TextDecoder().decode(value)}}
}
try{
 const one=await(await post('join',{nickname:'첫째'})).json(),two=await(await post('join',{nickname:'둘째'})).json()
 const read1=await stream(one.token),read2=await stream(two.token)
 assert.equal((await read1()).players.length,2);assert.equal((await read2()).players.length,2)
 assert.equal((await post('action',{type:'move',x:1,z:0},'not-a-token')).status,401,'unknown session rejected')
 assert.equal((await fetch(base+'/api/park/join',{method:'POST',headers:{Origin:'http://another-host.test','Content-Type':'application/json'},body:'{"nickname":"외부"}'})).status,403,'cross-origin mutation rejected')
 await post('action',{type:'chat',text:'같이 타요'},one.token)
 let received=false;for(let i=0;i<10;i++){const update=await read2();if(update.messages.some(m=>m.playerId===one.id&&m.text==='같이 타요')){received=true;break}}assert(received,'chat reaches second client')
 assert.equal((await post('action',{type:'chat',text:'NPC 메시지'},'npc-0')).status,401)
 Object.assign(park.world.session(one.token).player,SHOP.entrance)
 assert.equal((await post('action',{type:'snack',item:'cotton'},one.token)).status,200)
 let snackShared=false;for(let i=0;i<10;i++){if((await read2()).players.find(p=>p.id===one.id).outfit.accessory===1){snackShared=true;break}}assert(snackShared,'snack updates reach other visitors')
 Object.assign(park.world.session(one.token).player,{x:0,z:2})
 await post('action',{type:'move',x:1,z:0,seq:1},one.token)
 let moved=false;for(let i=0;i<8;i++){const update=await read2();if(update.players.find(p=>p.id===one.id).moving){moved=true;break}}assert(moved,'second browser receives first browser movement')
 for(const joined of[one,two])Object.assign(park.world.session(joined.token).player,RIDES[1].boarding)
 await Promise.all([post('action',{type:'board',ride:'viking'},one.token),post('action',{type:'board',ride:'viking'},two.token)])
 let together=false;for(let i=0;i<10;i++){const update=await read1();if(update.players.every(p=>p.ride==='viking')){assert.notEqual(update.players[0].seat,update.players[1].seat);together=true;break}}assert(together,'two real streaming clients share a ride')
 await post('leave',{},two.token)
 let left=false;for(let i=0;i<10;i++){if((await read1()).players.length===1){left=true;break}}assert(left,'departures broadcast')
 assert.equal((await(await fetch(base+'/api/park/info')).json()).urls.every(url=>url.endsWith('/#park')),true)
 console.log('PASS HTTP/SSE: two clients, shared movement and boarding, unique seats, leave broadcast, invalid token and origin rejection')
}finally{for(const controller of controllers)controller.abort();park.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}
