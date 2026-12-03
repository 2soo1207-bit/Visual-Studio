import * as THREE from 'three'
import { makeRide3D } from './rides.ts'
import { eveningSky, boardwalkMaterial, addEveningDecor } from './atmosphere.ts'
import { SHOP, parkLighting, RIDES, SHIRTS, SKIN, HAIR, TROUSERS, rideSeatPose } from './shared.ts'
import type { Outfit, ParkPlayer, ParkSnapshot, RideId } from './shared.ts'

const sphere = new THREE.SphereGeometry(1, 20, 14)
const materialCache = new Map<string, THREE.MeshStandardMaterial>()
function mat(color: string) { if (!materialCache.has(color)) materialCache.set(color, new THREE.MeshStandardMaterial({ color, roughness: .9 })); return materialCache.get(color)! }
function ball(group: THREE.Object3D, color: string, p: [number, number, number], s: [number, number, number]) {
  const mesh = new THREE.Mesh(sphere, mat(color)); mesh.position.set(...p); mesh.scale.set(...s); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); return mesh
}
function box(group: THREE.Object3D, color: string, p: [number, number, number], s: [number, number, number]) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...s), mat(color)); mesh.position.set(...p); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); return mesh
}
function cylinder(group: THREE.Object3D, color: string, x: number, y: number, z: number, radius: number, height: number) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 24), mat(color)); mesh.position.set(x, y, z); mesh.receiveShadow = mesh.castShadow = true; group.add(mesh); return mesh
}
export function createAvatar(outfit: Outfit) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body)
  const skin = SKIN[outfit.skin]!, shirt = SHIRTS[outfit.shirt]!, hair = HAIR[outfit.hair]!, pants = TROUSERS[outfit.trousers]!
  ball(body, shirt, [0, .56, 0], [.28, .31, .20])
  ball(body, pants, [0, .30, 0], [.245, .15, .18])
  const arms: THREE.Group[] = [], legs: THREE.Group[] = []
  for (const side of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(side * .265, .68, 0); body.add(arm)
    ball(arm, shirt, [0, -.10, 0], [.095, .16, .10]); ball(arm, skin, [0, -.23, .015], [.083, .10, .085]); arms.push(arm)
    const leg = new THREE.Group(); leg.position.set(side * .12, .27, 0); body.add(leg)
    ball(leg, pants, [0, -.08, 0], [.095, .15, .10]); ball(leg, '#fff8e9', [0, -.205, .055], [.105, .075, .15]); legs.push(leg)
  }
  ball(body, skin, [0, 1.12, 0], [.445, .455, .39])
  for (const side of [-1, 1]) {
    ball(body, skin, [side * .425, 1.10, .005], [.08, .105, .075])
    ball(body, '#433e3b', [side * .135, 1.10, .368], [.033, .047, .021])
    ball(body, '#fffaf0', [side * .14 - .008, 1.12, .387], [.009, .011, .005])
    ball(body, '#eaa995', [side * .25, .99, .322], [.062, .032, .017])
  }
  ball(body, skin, [0, 1.035, .387], [.041, .038, .03])
  const smile = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-.045, .965, .363), new THREE.Vector3(0, .93, .375), new THREE.Vector3(.045, .965, .363))
  body.add(new THREE.Mesh(new THREE.TubeGeometry(smile, 12, .008, 5, false), mat('#a66e59')))
  const scalp = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 14, 0, Math.PI * 2, 0, Math.PI * .55), mat(hair))
  scalp.position.set(0, 1.18, -.045); scalp.scale.set(.46, .45, .40); body.add(scalp)
  for (let i = -2; i <= 2; i++) ball(body, hair, [i * .12, 1.365 - Math.abs(i) * .027, .25], [.13, .105, .13])
  if (outfit.style === 0) {
    box(body, '#ede4c8', [0, .47, .18], [.34, .30, .055])
    for (const side of [-1, 1]) { box(body, '#ede4c8', [side * .12, .68, .17], [.055, .21, .045]); ball(body, '#c49d5c', [side * .12, .59, .217], [.022, .022, .012]) }
  } else if (outfit.style === 1) {
    for (const y of [.48, .58, .68]) box(body, '#f7eedb', [0, y, .194], [.42 - Math.abs(.58 - y) * .7, .028, .022])
  } else {
    for (const side of [-1, 1]) ball(body, '#fff4d6', [side * .09, .79, .14], [.10, .045, .065])
  }
  if (outfit.accessory !== 2 && outfit.hat === 1) {
    ball(body, shirt, [0, 1.53, -.01], [.455, .19, .38]); ball(body, '#ffedb4', [0, 1.73, -.01], [.075, .075, .075])
  } else if (outfit.accessory !== 2 && outfit.hat === 2) {
    ball(body, shirt, [0, 1.52, -.01], [.46, .17, .39]); ball(body, shirt, [0, 1.43, .35], [.33, .045, .24])
  } else if (outfit.accessory !== 2 && outfit.hat === 3) {
    for (const side of [-1, 1]) { ball(body, hair, [side * .36, 1.46, -.03], [.15, .15, .15]); ball(body, shirt, [side * .38, 1.41, .08], [.055, .045, .035]) }
  }
  if (outfit.accessory === 2) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(.44, .035, 8, 32, Math.PI), mat('#e8a5ba'))
    band.position.set(0, 1.2, 0); body.add(band)
    for (const side of [-1, 1]) {
      const ear = ball(body, '#fff0d9', [side * .26, 1.82, 0], [.125, .36, .10]); ear.rotation.z = -side * .22
      const inner = ball(body, '#e6a1ad', [side * .26, 1.79, .065], [.057, .21, .025]); inner.rotation.z = -side * .22
    }
  } else if (outfit.accessory >= 0) {
    const prop = new THREE.Group(); prop.name='park-accessory'; prop.position.set(0, -.19, .13); prop.scale.setScalar(1.5); prop.rotation.x = -.35; arms[1]!.add(prop)
    if (outfit.accessory === 0) {
      cylinder(prop, '#bb783d', 0, .28, 0, .055, .68)
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; cylinder(prop, '#d59a54', Math.cos(a)*.05, .28, Math.sin(a)*.05, .016, .68) }
      cylinder(prop, '#f7e6ca', 0, -.01, 0, .067, .13)
    } else {
      cylinder(prop, '#efdab3', 0, .19, 0, .017, .5)
      for (const [x,y,z,r] of [[0,.58,0,.19],[-.09,.51,0,.13],[.08,.65,.02,.14],[.02,.76,0,.10],[.08,.48,.04,.12]]) ball(prop, '#efb3cc', [x!,y!,z!], [r!,r!*1.1,r!])
    }
  }
  return { root, body, arms, legs }
}
type Avatar = ReturnType<typeof createAvatar> & { label: HTMLDivElement; target: ParkPlayer }
export class ParkRenderer {
  renderer: THREE.WebGLRenderer
  scene = new THREE.Scene()
  camera = new THREE.OrthographicCamera(-20, 20, 14, -14, .1, 100)
  private host: HTMLElement
  private overlay: HTMLElement
  private avatars = new Map<string, Avatar>()
  private rides: ReturnType<typeof makeRide3D>[] = []
  private eyeCamera = new THREE.PerspectiveCamera(88, 1, .06, 150)
  private firstPerson = false
  private yaw = Math.PI
  private pitch = -.05
  private targetYaw = Math.PI
  private turnInput = 0
  private eyeReady = false
  private heldProp: THREE.Object3D | null = null
  private lookPointer: { id: number; x: number; y: number } | null = null
  private me = ''
  private focusedRide: RideId | null = null
  private full = true
  private follow = new THREE.Vector3(0, 0, 1)
  private projection = new THREE.Vector3()
  private lastSnapshot: ParkSnapshot = { now: Date.now(), players: [] }
  private selected: THREE.Mesh
  private clockOffset = 0
  private daySky = eveningSky()
  private nightSky = eveningSky(true)
  private night: boolean | null = null
  private ambient = new THREE.HemisphereLight('#e4f5ff', '#b5b99b', 2.4)
  private sun = new THREE.DirectionalLight('#fff2d9', 2.6)
  private fill = new THREE.DirectionalLight('#c9eaff', .8)
  constructor(host: HTMLElement, overlay: HTMLElement) {
    this.host = host; this.overlay = overlay
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false })
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.setClearColor('#625587'); this.scene.background = this.daySky; this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.05
    this.renderer.domElement.tabIndex = 0; this.renderer.domElement.setAttribute('aria-label', '놀이공원 3D 지도. 방향키로 내 캐릭터를 이동합니다.')
    host.append(this.renderer.domElement); this.scene.add(this.eyeCamera)
    const canvas = this.renderer.domElement; canvas.style.touchAction = 'none'
    canvas.addEventListener('pointerdown', event => {
      if (!this.firstPerson || event.button !== 0) return
      this.lookPointer = { id: event.pointerId, x: event.clientX, y: event.clientY }; canvas.setPointerCapture(event.pointerId)
    })
    canvas.addEventListener('pointermove', event => {
      const p = this.lookPointer; if (!p || p.id !== event.pointerId) return
      this.targetYaw -= (event.clientX-p.x)*.004; this.pitch = THREE.MathUtils.clamp(this.pitch-(event.clientY-p.y)*.004, -1.1, 1.1)
      p.x = event.clientX; p.y = event.clientY
    })
    const endLook = () => { this.lookPointer = null }
    canvas.addEventListener('pointerup',endLook); canvas.addEventListener('pointercancel',endLook); canvas.addEventListener('lostpointercapture',endLook)
    this.scene.add(this.ambient)
    const sun = this.sun; sun.position.set(-10, 22, 12); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024)
    sun.shadow.camera.left = sun.shadow.camera.bottom = -22; sun.shadow.camera.right = sun.shadow.camera.top = 22; sun.shadow.normalBias = .035; this.scene.add(sun)
    const fill = this.fill; fill.position.set(0, 9, 20); this.scene.add(fill)
    const park = new THREE.Group(); this.scene.add(park)
    const ground = box(park, '#5d4e72', [0, -.25, 1], [34, .45, 29]); ground.material = boardwalkMaterial()
    box(park, '#f3e6cf', [0, .005, 1], [3.4, .025, 28])
    box(park, '#f3e6cf', [0, .01, 1.5], [33, .026, 2.8])
    cylinder(park, '#e7d4c9', 0, .035, 1.5, 2.9, .06)
    const pads = ['#edd2d6', '#c0dce0', '#e4d3eb']
    RIDES.forEach((ride, index) => {
      cylinder(park, pads[index]!, ride.x, .035, ride.z, 4.5, .06)
      const ring = new THREE.Mesh(new THREE.RingGeometry(4.26, 4.30, 64), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .45, side: THREE.DoubleSide }))
      ring.rotation.x = -Math.PI / 2; ring.position.set(ride.x, .075, ride.z); park.add(ring)
      const model = makeRide3D(ride.id); model.init(); model.root.position.set(ride.x, .13, ride.z)
      this.scene.add(model.root); this.rides.push(model)
      cylinder(park, '#f2c29a', ride.boarding.x, .08, ride.boarding.z, .45, .07)
    })
    this.selected = new THREE.Mesh(new THREE.RingGeometry(.62, .69, 48), new THREE.MeshBasicMaterial({ color: '#ffd098', transparent: true, opacity: .65, side: THREE.DoubleSide }))
    this.selected.rotation.x = -Math.PI / 2; this.scene.add(this.selected); this.selected.visible = false
    // Trees and benches frame the paths, leaving all three entrances unobstructed.
    const trees = [[-15,-11],[15,-11],[15,11]]
    trees.forEach(([x, z], i) => {
      cylinder(park, '#655064', x!, .75, z!, .20, 1.5)
      ball(park, i % 2 ? '#78b899' : '#64a789', [x!, 2.0, z!], [1.25, 1.45, 1.15])
      ball(park, '#97c9a2', [x! - .4, 2.2, z! + .25], [.92, 1.0, .85])
    })
    for (const [x,z] of [[-4,-9],[4,-9],[-13,4],[12,7]]) {
      box(park, '#d8b48b', [x!, .48, z!], [1.8,.15,.6]); box(park, '#d5a578', [x!, .91, z!-.22], [1.8,.65,.12])
      for(const side of [-1,1])box(park,'#51425f',[x!+side*.65,.23,z!],[.12,.5,.45])
    }
    for (let i = -16; i <= 16; i += 1.2) {
      if (Math.abs(i) < 2) continue
      box(park, '#f4e6cc', [i, .43, 14.3], [.10,.9,.12]); ball(park, '#ffd493', [i,.91,14.3],[.12,.12,.12])
    }
    for (const x of [-9,9]) box(park,'#f4e6cc',[x,.48,14.3],[13.5,.09,.10])
    for (let i=0;i<30;i++) {
      const x=Math.sin(i*43.13)*15,z=Math.cos(i*21.73)*12
      if(RIDES.some(r=>Math.hypot(r.x-x,r.z-z)<4.8)||Math.abs(x)<2||Math.abs(z-1.5)<1.7)continue
      for(let j=0;j<3;j++)ball(park,['#d77d77','#efb26d','#b37fa5'][i%3]!,[x+Math.sin(j*2.1)*.13,.12,z+Math.cos(j*2.1)*.13],[.10,.12,.10])
    }
    for(const [x,z] of [[-11,10],[8,11],[-12,-10],[12,-10]]){
      cylinder(park,'#d6a6b5',x!, .2,z!, .65,.4)
      for(let i=0;i<8;i++){const a=i*Math.PI/4;ball(park,['#f4b4cd','#f8d57d','#a59fda'][i%3]!,[x!+Math.cos(a)*.4,.55,z!+Math.sin(a)*.4],[.18,.14,.18])}
    }
    cylinder(park,'#e4c485',SHOP.x+2,.85,SHOP.z-2,.05,1.7)
    box(park,'#efc8d6',[SHOP.x+2,1.5,SHOP.z-2],[1.2,.35,.09])
    addEveningDecor(this.scene)
    new ResizeObserver(() => this.resize()).observe(host); this.resize()
  }
  setLocal(id: string) { this.eyeReady=false;this.me = id; this.full = this.host.clientWidth > 700; this.resize() }
  toggleMap() { this.full = this.firstPerson ? true : !this.full; this.firstPerson = false; this.resize(); return this.full }
  isFull() { return this.full }
  isFirstPerson() { return this.firstPerson }
  toggleFirstPerson() {
    if (!this.me) return false
    this.firstPerson = !this.firstPerson; this.lookPointer = null
    this.eyeReady=false; this.turnInput=0
    if (this.firstPerson) { const me = this.lastSnapshot.players.find(p => p.id === this.me); this.yaw = me?.ride ? 0 : me?.facing ?? Math.PI; this.targetYaw=this.yaw; this.pitch = -.05 }
    return this.firstPerson
  }
  movement(x: number, z: number) {
    this.turnInput = this.firstPerson ? x : 0
    if (!this.firstPerson) return { x, z }
    return { x: -Math.sin(this.yaw)*z, z: -Math.cos(this.yaw)*z }
  }
  resize() {
    const { width, height } = this.host.getBoundingClientRect(); if (!width || !height) return
    this.renderer.setSize(width,height); const aspect = width/height
    this.eyeCamera.aspect=aspect;this.eyeCamera.updateProjectionMatrix()
    const vertical = this.full ? Math.max(33, 39/aspect) : this.focusedRide ? Math.max(17,9/aspect) : 15
    this.camera.left=-vertical*aspect/2;this.camera.right=vertical*aspect/2;this.camera.top=vertical/2;this.camera.bottom=-vertical/2;this.camera.updateProjectionMatrix()
  }
  snapshot(snapshot: ParkSnapshot) {
    this.lastSnapshot=snapshot;
    const visiblePlayers=[...snapshot.players,...(snapshot.npcs??[])]; this.clockOffset=snapshot.now-Date.now()
    const focused=snapshot.players.find(p=>p.id===this.me)?.ride??null
    if(focused!==this.focusedRide){this.focusedRide=focused;this.resize()}
    const alive=new Set(visiblePlayers.map(p=>p.id))
    for(const [id,avatar] of this.avatars)if(!alive.has(id)){
      this.scene.remove(avatar.root); avatar.label.remove(); avatar.root.traverse(child=>{if(child instanceof THREE.Mesh && child.geometry !== sphere)child.geometry.dispose()});this.avatars.delete(id)
    }
    for(const player of visiblePlayers){
      let avatar=this.avatars.get(player.id)
      if(avatar&&avatar.target.outfit.accessory!==player.outfit.accessory){
        if(player.id===this.me&&this.heldProp){this.eyeCamera.remove(this.heldProp);this.heldProp=null}
        this.scene.remove(avatar.root);avatar.label.remove();avatar.root.traverse(child=>{if(child instanceof THREE.Mesh&&child.geometry!==sphere)child.geometry.dispose()});this.avatars.delete(player.id);avatar=undefined
      }
      if(!avatar){
        const parts=createAvatar(player.outfit),label=document.createElement('div');label.className='park-name';label.textContent=(player.id===this.me?'나 · ':'')+player.nickname;label.classList.toggle('is-me',player.id===this.me);label.dataset.playerId=player.id;this.overlay.append(label)
        parts.root.position.set(player.x,0,player.z);this.scene.add(parts.root);avatar={...parts,label,target:player};this.avatars.set(player.id,avatar)

      }
      avatar.target=player
    }
  }
  clear() { this.snapshot({now:Date.now(),players:[]});this.me='';if(this.heldProp)this.eyeCamera.remove(this.heldProp);this.heldProp=null;this.eyeReady=false;this.full=true;this.firstPerson=false;this.lookPointer=null;this.resize() }
  render(dt: number) {
    const seconds=(Date.now()+this.clockOffset)/1000
    const night=parkLighting(seconds*1000).night
    if(night!==this.night){this.night=night;this.scene.background=night?this.nightSky:this.daySky;this.host.closest<HTMLElement>('.park-room')!.dataset.lighting=night?'night':'day';this.scene.traverse(object=>{if(object instanceof THREE.PointLight&&object.userData.nightLamp)object.intensity=night?16:0})}
    const lightBlend=1-Math.exp(-dt*2)
    this.ambient.intensity+=((night?.65:2.4)-this.ambient.intensity)*lightBlend
    this.sun.intensity+=((night?.35:2.6)-this.sun.intensity)*lightBlend
    this.fill.intensity+=((night?.25:.8)-this.fill.intensity)*lightBlend
    if(this.firstPerson){this.targetYaw-=this.turnInput*dt*1.8;this.yaw+=(this.targetYaw-this.yaw)*(1-Math.exp(-dt*9))}
    const cups=this.lastSnapshot.cups
    const extrapolation=Math.min(.25,Math.max(0,(seconds*1000-this.lastSnapshot.now)/1000))
    const cupAngles=cups?cups.spins.map(cup=>cup.angle+cup.speed*extrapolation):Array<number>(4).fill(seconds*1.15)
    const cupOrbit=cups?cups.orbit+.5*extrapolation:seconds*.5
    const local=this.lastSnapshot.players.find(p=>p.id===this.me)
    const target= !this.full && local ? new THREE.Vector3(local.ride?RIDES.find(r=>r.id===local.ride)!.x:local.x,0,local.ride?RIDES.find(r=>r.id===local.ride)!.z:local.z) : new THREE.Vector3(0,1.8,.8)
    if(!this.full&&local?.ride){
      const height=local.ride==='cups'?2.2:3.5
      target.addScaledVector(new THREE.Vector3(0,29,-26).normalize(),height)
    }
    this.follow.lerp(target,1-Math.exp(-dt*5))
    this.camera.position.set(this.follow.x,26+this.follow.y,this.follow.z+29);this.camera.lookAt(this.follow)
    for (const ride of this.rides) ride.update(seconds,cupAngles,cupOrbit,night)
    for(const [id,avatar] of this.avatars){
      const player=avatar.target,blend=1-Math.exp(-dt*16)
      if(player.ride){
        const ride=RIDES.find(r=>r.id===player.ride)!,pose=rideSeatPose(player.ride,player.seat,seconds,cupAngles[Math.floor(player.seat/3)]!,cupOrbit)
        avatar.root.position.set(ride.x+pose.x,.13+pose.y,ride.z+pose.z)
        avatar.root.rotation.set(0,0,pose.roll);avatar.root.rotateY(pose.yaw);avatar.root.scale.setScalar(.72)
        avatar.legs.forEach(leg=>{leg.rotation.x=-.9});avatar.arms.forEach((arm,i)=>{arm.rotation.x=-.5;arm.rotation.z=i?-.12:.12});avatar.body.position.y=0
      }else{
        avatar.root.position.lerp(new THREE.Vector3(player.x,player.activity==='sit'||player.activity==='staff'?.38:0,player.z),blend)
        let difference=player.facing-avatar.root.rotation.y;difference=Math.atan2(Math.sin(difference),Math.cos(difference));avatar.root.rotation.y+=difference*blend;avatar.root.rotation.z=0;avatar.root.scale.setScalar(1)
        avatar.body.position.y=player.moving?Math.abs(Math.sin(seconds*11))*.055:0
        avatar.legs.forEach((leg,i)=>leg.rotation.x=player.activity==='sit'?-1.25:player.moving?Math.sin(seconds*7+i*Math.PI)*.3:0)
        avatar.arms.forEach((arm,i)=>{arm.rotation.x=player.moving?-Math.sin(seconds*11+i*Math.PI)*.4:0;arm.rotation.z=0})
      }
      if(player.outfit.accessory>=0&&player.outfit.accessory!==2){avatar.arms[1]!.rotation.x=-.9;avatar.arms[1]!.rotation.z=-.15}
      avatar.label.classList.toggle('is-npc',Boolean(player.npc))
      avatar.label.setAttribute('aria-label',`${player.nickname} · ${player.npc?'공원 캐릭터':'접속자'}`)
      const name=avatar.label.querySelector('.park-name-text')
      if(!name){const text=document.createElement('span');text.className='park-name-text';text.textContent=(id===this.me?'나 · ':'')+player.nickname;avatar.label.replaceChildren(text)}
      const message=player.activity==='staff'&&local&&!local.ride&&Math.hypot(local.x-player.x,local.z-player.z)<4?{text:'어떤 거 드릴까요?'}:!player.npc?[...(this.lastSnapshot.messages??[])].reverse().find(m=>m.playerId===id&&seconds*1000-m.time<6500):undefined
      let bubble=avatar.label.querySelector<HTMLSpanElement>('.park-speech')
      if(message){if(!bubble){bubble=document.createElement('span');bubble.className='park-speech';avatar.label.append(bubble)}bubble.textContent=message.text}else bubble?.remove()
      // Hide only the local head/body in first person, so the camera cannot clip inside it.
      avatar.root.visible = !(this.firstPerson && id===this.me)
    }
    const localAvatar=this.avatars.get(this.me)
    if(this.firstPerson && localAvatar){
      localAvatar.root.updateMatrixWorld(true)
      const eye=localAvatar.root.position.clone().add(new THREE.Vector3(0,localAvatar.target.ride?1.25:1.85,0))
      if(!this.eyeReady){this.eyeCamera.position.copy(eye);this.eyeReady=true}else this.eyeCamera.position.lerp(eye,1-Math.exp(-dt*9))
      const look=new THREE.Vector3(Math.sin(this.yaw)*Math.cos(this.pitch),Math.sin(this.pitch),Math.cos(this.yaw)*Math.cos(this.pitch))
      if(localAvatar.target.ride)look.applyAxisAngle(new THREE.Vector3(0,1,0),rideSeatPose(localAvatar.target.ride,localAvatar.target.seat,seconds,cupAngles[Math.floor(localAvatar.target.seat/3)]!,cupOrbit).yaw)
      // Keep the horizon level on rides instead of inheriting the boat's roll.
      this.eyeCamera.up.set(0,1,0);this.eyeCamera.lookAt(this.eyeCamera.position.clone().add(look))
      if(!this.heldProp){const prop=localAvatar.root.getObjectByName('park-accessory');if(prop){this.heldProp=prop.clone();this.heldProp.position.set(.5,-.43,-.85);this.heldProp.rotation.set(.15,0,-.18);this.heldProp.scale.setScalar(.55);ball(this.heldProp,SKIN[localAvatar.target.outfit.skin]!,[0,-.03,0],[.09,.10,.10]);ball(this.heldProp,SHIRTS[localAvatar.target.outfit.shirt]!,[0,-.20,.08],[.105,.17,.11]);this.eyeCamera.add(this.heldProp)}}

    }
    if(this.firstPerson&&localAvatar){
      for(const [id,avatar] of this.avatars){
        if(id===this.me)continue
        const head=avatar.root.localToWorld(new THREE.Vector3(0,1.12,0))
        avatar.root.visible=head.distanceTo(this.eyeCamera.position)>.65
      }
    }
    if(this.heldProp)this.heldProp.visible=this.firstPerson
    const activeCamera=this.firstPerson&&localAvatar?this.eyeCamera:this.camera
    for(const [id,avatar] of this.avatars){
      const player=avatar.target
      this.projection.copy(avatar.root.position);this.projection.y+=player.ride?1.36:1.93;this.projection.project(activeCamera)
      const x=(this.projection.x*.5+.5)*this.host.clientWidth,y=(-this.projection.y*.5+.5)*this.host.clientHeight
      avatar.label.style.transform=`translate(-50%,-100%) translate(${x}px,${y}px)`;avatar.label.hidden=Boolean(player.npc&&player.ride&&!this.firstPerson)||(this.firstPerson&&id===this.me)||this.projection.z < -1||this.projection.z>1||x<0||x>this.host.clientWidth||y<0||y>this.host.clientHeight
      if(id===this.me){this.selected.visible=!player.ride&&!this.firstPerson;this.selected.position.set(avatar.root.position.x,.09,avatar.root.position.z)}
    }
    this.renderer.render(this.scene,activeCamera)
  }
}
