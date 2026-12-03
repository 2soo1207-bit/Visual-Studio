import { randomBytes, randomUUID } from 'node:crypto'
import { CUP_MAX_SPEED, SHOP, RIDES, randomOutfit, validNickname, movePlayer, nearestRide } from '../src/park/shared.ts'

export class ParkWorld {
  constructor({ clock = Date.now, random = Math.random, maxPlayers = 48, npcCount = 10 } = {}) {
    this.clock = clock; this.random = random; this.maxPlayers = maxPlayers; this.sessions = new Map()
    this.cups = { spins:Array.from({length:4},()=>({angle:0,speed:1.15})), orbit:0 }
    this.messages = []; this.messageSerial = 0
    this.npcs = Array.from({length:npcCount}, (_,i)=>({id:'npc-'+i,nickname:['미소','하루','루루','보리','모모','두리','소미','하니','구름','별이'][i%10],npc:true,outfit:randomOutfit(random),x:0,z:1.5,facing:0,moving:false,ride:null,seat:-1}))
    this.staff = {id:'shop-staff',nickname:'매점 직원',npc:true,outfit:{...randomOutfit(random),shirt:4,style:0,hat:2},x:SHOP.x,z:SHOP.z+.3,facing:0,moving:false,ride:null,seat:-1,activity:'staff'}
    this.npcTime = 0
  }
  join(nickname) {
    const name = validNickname(nickname)
    if (!name) throw new Error('닉네임은 1~12자로 입력해 주세요.')
    if (this.sessions.size >= this.maxPlayers) throw new Error('놀이공원이 가득 찼습니다. 잠시 후 다시 입장해 주세요.')
    const token = randomBytes(24).toString('hex'), id = randomUUID()
    const outfit = randomOutfit(this.random)
    const used = new Set([...this.sessions.values()].map(s => s.player.outfit.shirt + s.player.outfit.trousers * 8 + s.player.outfit.style * 32))
    const first = outfit.shirt + outfit.trousers * 8 + outfit.style * 32
    for (let offset = 0; offset < 96; offset++) {
      const index = (first + offset) % 96
      if (!used.has(index)) { outfit.shirt = index % 8; outfit.trousers = Math.floor(index / 8) % 4; outfit.style = Math.floor(index / 32); break }
    }
    const player = { id, nickname: name, outfit, x: (this.random() - .5) * 2, z: 1.6 + this.random(), facing: 0, moving: false, ride: null, seat: -1 }
    this.sessions.set(token, { player, input: { x: 0, z: 0 }, lastInput: this.clock(), lastSeen: this.clock(), connected: false, sequence: -1 })
    return { id, token, snapshot: this.snapshot() }
  }
  session(token) { const session = this.sessions.get(token); if (!session) throw new Error('다시 입장해 주세요.'); return session }
  command(token, data) {
    const session = this.session(token), player = session.player
    session.lastSeen = this.clock()
    if (data.type === 'move') {
      if (!Number.isFinite(data.x) || !Number.isFinite(data.z)) throw new Error('잘못된 이동 입력입니다.')
      if (Number.isInteger(data.seq)) { if (data.seq <= session.sequence) return { ok: true }; session.sequence = data.seq }
      session.input = { x: Math.max(-1, Math.min(1, data.x)), z: Math.max(-1, Math.min(1, data.z)) }; session.lastInput = this.clock()
    } else if (data.type === 'snack') {
      if (player.ride || Math.hypot(player.x-SHOP.entrance.x,player.z-SHOP.entrance.z)>2.2) throw new Error('매점 입구 가까이에서 골라 주세요.')
      if (data.item !== 'churros' && data.item !== 'cotton') throw new Error('매점에서 간식을 골라 주세요.')
      player.outfit.accessory=data.item==='churros'?0:1
    } else if (data.type === 'spin') {
      if(player.ride!=='cups') throw new Error('회전컵에 탑승해 주세요.')
      const interval=this.clock()-(session.lastSpin??-Infinity)
      if(interval<70)return {ok:true}
      session.lastSpin=this.clock()
      const cup=this.cups.spins[Math.floor(player.seat/3)]
      cup.speed=Math.min(CUP_MAX_SPEED,cup.speed+(interval<450?1.8:.75))
    } else if (data.type === 'board') {
      if (player.ride) throw new Error('이미 탑승 중입니다.')
      const ride = RIDES.find(r => r.id === data.ride)
      if (!ride || Math.hypot(player.x - ride.boarding.x, player.z - ride.boarding.z) > 2.45) throw new Error('입구 가까이에서 탑승해 주세요.')
      const occupied = new Set([...this.sessions.values()].filter(s => s.player.ride === ride.id).map(s => s.player.seat))
      const seat = Array.from({ length: ride.seats }, (_, i) => i).find(i => !occupied.has(i))
      if (seat === undefined) throw new Error('빈자리가 없습니다. 잠시 기다려 주세요.')
      player.ride = ride.id; player.seat = seat; player.moving = false; session.input = { x: 0, z: 0 }
    } else if (data.type === 'leaveRide') {
      const ride = RIDES.find(r => r.id === player.ride)
      if (ride) { player.x = ride.boarding.x + (player.seat % 3 - 1) * .4; player.z = ride.boarding.z + .5 }
      player.ride = null; player.seat = -1; session.input = { x: 0, z: 0 }
    } else if (data.type === 'chat') {
      if (player.npc) throw new Error('방문자만 채팅할 수 있습니다.')
      if (typeof data.text !== 'string') throw new Error('메시지를 입력해 주세요.')
      const text = data.text.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, '').trim()
      if (!text || [...text].length > 120) throw new Error('메시지는 1~120자로 입력해 주세요.')
      if (session.lastChat !== undefined && this.clock()-session.lastChat < 800) throw new Error('잠시 후 보내 주세요.')
      session.lastChat=this.clock()
      this.messages.push({id:++this.messageSerial,playerId:player.id,nickname:player.nickname,text,time:this.clock()})
      this.messages=this.messages.slice(-40)
    } else if (data.type === 'heartbeat') { /* Keeps hidden, connected visitors present. */ }
    else throw new Error('알 수 없는 요청입니다.')
    return { ok: true }
  }
  leave(token) { this.sessions.delete(token) }
  tick(dt) {
    const now = this.clock()
    const step = Math.min(dt,.1)
    for(const cup of this.cups.spins){cup.speed=1.15+(cup.speed-1.15)*Math.exp(-step*.8);cup.angle=(cup.angle+cup.speed*step)%(Math.PI*2)}
    this.cups.orbit=(this.cups.orbit+.5*step)%(Math.PI*2)
    this.npcTime += step
    const route=[[-12,1.5],[-4,1.5],[0,-.8],[4,1.5],[12,1.5],[12,10],[5,12.5],[-5,12.5],[-12,10]]
    for(const [i,npc] of this.npcs.entries()){
      if(i<4)continue
      if(i===4){npc.x=-13;npc.z=4;npc.facing=0;npc.activity='sit';npc.moving=false;continue}
      if(i===6){npc.x=5.1;npc.z=1.2;npc.facing=2.63;npc.activity='watch';npc.moving=false;continue}
      // Four visitors stroll at a comfortable pace, pausing briefly at waypoints.
      const phase=this.npcTime+i*3,cycle=phase%20,walkTime=Math.floor(phase/20)*17+Math.min(cycle,17)
      const progress=(walkTime*.10+i*1.37)%route.length,index=Math.floor(progress),a=route[index],b=route[(index+1)%route.length],t=progress-index
      npc.x=a[0]+(b[0]-a[0])*t;npc.z=a[1]+(b[1]-a[1])*t;npc.facing=Math.atan2(b[0]-a[0],b[1]-a[1]);npc.moving=cycle<17;npc.activity=npc.moving?'walk':'pause'


    }
    for (const [token, session] of this.sessions) {
      if ((!session.connected && now - session.lastSeen > 15000) || now - session.lastSeen > 45000) { this.sessions.delete(token); continue }
      movePlayer(session.player, now - session.lastInput < 500 ? session.input : { x: 0, z: 0 }, Math.min(dt, .1))
    }
  }
  snapshot() {
    // NPCs yield seats immediately to real visitors, so they never block boarding.
    const occupied = new Map(RIDES.map(r=>[r.id,new Set([...this.sessions.values()].filter(s=>s.player.ride===r.id).map(s=>s.player.seat))]))
    for(const [i,npc] of this.npcs.slice(0,4).entries()){
      const ride=RIDES[i%3],used=occupied.get(ride.id)
      const seat=Array.from({length:ride.seats},(_,j)=>ride.seats-1-j).find(j=>!used.has(j))
      npc.ride=seat===undefined?null:ride.id;npc.seat=seat??-1;npc.x=ride.boarding.x;npc.z=ride.boarding.z+.6
      if(seat!==undefined)used.add(seat)
    }
    return { now: this.clock(), cups:{orbit:this.cups.orbit,spins:this.cups.spins.map(cup=>({...cup}))}, messages:this.messages.map(m=>({...m})), npcs:[...this.npcs,this.staff].map(p=>({...p,outfit:{...p.outfit}})), players: [...this.sessions.values()].map(s => ({ ...s.player, outfit: { ...s.player.outfit } })) } }
  nearest(token) { return nearestRide(this.session(token).player) }
}
