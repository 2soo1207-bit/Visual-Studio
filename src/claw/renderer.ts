import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { createPlush } from './plush.ts'
import { ClawGame, FLOOR_Y } from './model.ts'

const up = new THREE.Vector3(0, 1, 0)
function material(color: string, metalness = 0, roughness = .45) { return new THREE.MeshStandardMaterial({ color, metalness, roughness }) }
const mint = material('#486e68', .48, .28), cream = material('#ede6d3', .18, .35)
const dark = material('#233936', .28, .4), steel = material('#b7c7c7', .94, .2), brass = material('#d8b97a', .72, .3)
function box(group: THREE.Object3D, x: number, y: number, z: number, w: number, h: number, d: number, mat: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); return mesh
}
function rod(group: THREE.Object3D, start: THREE.Vector3, end: THREE.Vector3, radius: number, mat: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 1, 12), mat)
  fitRod(mesh, start, end); mesh.castShadow = true; group.add(mesh); return mesh
}
function fitRod(mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) {
  mesh.position.copy(a).add(b).multiplyScalar(.5); mesh.scale.y = a.distanceTo(b)
  mesh.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize())
}
function label(text: string, width: number, height: number, color: string, fontSize = 100) {
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = Math.round(1024 * height / width)
  const ctx = canvas.getContext('2d')!; ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.font = `500 ${canvas.height * Math.min(.9, fontSize / 100 * .8)}px Georgia, serif`; ctx.fillText(text, 512, canvas.height / 2)
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }))
}
function litScene(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
  scene.add(new THREE.HemisphereLight('#fff9e9', '#97a59f', 2.3))
  const key = new THREE.DirectionalLight('#fff7e5', 3.4); key.position.set(-4, 9, 7); key.castShadow = true
  key.shadow.mapSize.set(1024, 1024); key.shadow.camera.left = key.shadow.camera.bottom = -5; key.shadow.camera.right = key.shadow.camera.top = 5
  key.shadow.normalBias = .025; key.shadow.bias = -.0001; scene.add(key)
  const fill = new THREE.DirectionalLight('#e5f0ff', 1.1); fill.position.set(6, 5, -3); scene.add(fill)
  const pmrem = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment()
  const environment = pmrem.fromScene(room, .04); scene.environment = environment.texture; scene.environmentIntensity = .45
  room.dispose(); pmrem.dispose(); return environment
}

/** Three radial fingers. Positive tip radius throughout the closure prevents crossing. */
export function fingerPoints(openness: number, index: number): THREE.Vector3[] {
  const angle = index * Math.PI * 2 / 3 + Math.PI / 2
  const points = [[.21, -.11], [.35 + openness * .17, -.40], [.15 + openness * .48, -.76 + openness * .11]]
  return points.map(([r, y]) => new THREE.Vector3(Math.cos(angle) * r!, y!, Math.sin(angle) * r!))
}

export class ClawRenderer {
  scene = new THREE.Scene()
  camera = new THREE.PerspectiveCamera(36, 1, .1, 80)
  renderer: THREE.WebGLRenderer
  controls: OrbitControls
  private game: ClawGame
  private host: HTMLElement
  private claw = new THREE.Group()
  private cable: THREE.Mesh
  private carriage: THREE.Group
  private fingers: { rods: THREE.Mesh[]; joints: THREE.Mesh[] }[] = []
  private shadowMarker: THREE.Mesh
  private batches: { mesh: THREE.InstancedMesh; entries: { toy: number; local: THREE.Matrix4; index: number }[] }[] = []
  private transform = new THREE.Matrix4()
  private unitScale = new THREE.Vector3(1, 1, 1)
  private bodyPosition = new THREE.Vector3()
  private bodyRotation = new THREE.Quaternion()
  private resizeObserver: ResizeObserver
  constructor(host: HTMLElement, game: ClawGame) {
    this.host = host; this.game = game
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap; this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.1
    this.renderer.shadowMap.autoUpdate = false
    this.renderer.domElement.setAttribute('aria-label', '3차원 인형뽑기 기계. 드래그하여 회전합니다. 방향키로 집게를 옮기고 스페이스로 뽑습니다.')
    this.renderer.domElement.tabIndex = 0; this.renderer.domElement.style.touchAction = 'none'
    host.append(this.renderer.domElement)
    litScene(this.scene, this.renderer)
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ color: '#203d31', opacity: .16 }))
    ground.rotation.x = -Math.PI / 2; ground.position.y = -.02; ground.receiveShadow = true; this.scene.add(ground)
    const machine = new THREE.Group(); this.scene.add(machine)
    this.makeMachine(machine)
    this.carriage = new THREE.Group(); machine.add(this.carriage)
    box(this.carriage, 0, 5.95, 0, 5.05, .11, .14, steel)
    box(this.carriage, 0, 5.90, 0, .48, .19, .48, dark)
    this.cable = rod(machine, new THREE.Vector3(0, 5.9, 0), new THREE.Vector3(0, 5.5, 0), .025, dark)
    machine.add(this.claw)
    const head = new THREE.Mesh(new THREE.CylinderGeometry(.18, .23, .24, 32), steel); this.claw.add(head)
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(.19, .19, .07, 32), brass); cap.position.y = .11; this.claw.add(cap)
    for (let i = 0; i < 3; i++) {
      const points = fingerPoints(1, i)
      const rods = [rod(this.claw, points[0]!, points[1]!, .042, steel), rod(this.claw, points[1]!, points[2]!, .037, steel)]
      const joints = points.map((p, j) => {
        const mesh = new THREE.Mesh(new THREE.SphereGeometry(j === 2 ? .061 : .059, 12, 8), j === 2 ? dark : steel)
        mesh.position.copy(p); this.claw.add(mesh); return mesh
      })
      this.fingers.push({ rods, joints })
    }
    const ringMat = new THREE.MeshBasicMaterial({ color: '#f0dca2', transparent: true, opacity: .5, depthWrite: false, side: THREE.DoubleSide })
    this.shadowMarker = new THREE.Mesh(new THREE.RingGeometry(.32, .35, 48), ringMat)
    this.shadowMarker.rotation.x = -Math.PI / 2; machine.add(this.shadowMarker)
    this.buildToyInstances()
    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.target.set(0, 3.15, 0); this.controls.enableDamping = true; this.controls.dampingFactor = .09
    this.controls.enablePan = false; this.controls.minPolarAngle = Math.PI * .2; this.controls.maxPolarAngle = Math.PI * .53
    this.controls.rotateSpeed = .6; this.controls.minDistance = 9; this.controls.maxDistance = 24
    this.resizeObserver = new ResizeObserver(() => this.resize()); this.resizeObserver.observe(host)
    this.resize(); this.front()
  }
  private makeMachine(machine: THREE.Group) {
    // Cabinet is built around an actual center opening, never a black decal over a solid panel.
    box(machine, 0, .18, 0, 5.6, .28, 4.35, dark)
    box(machine, 0, 1.12, -2.1, 5.5, 1.8, .15, mint)
    for (const s of [-1, 1]) {
      box(machine, s * 2.7, 1.12, 0, .18, 1.8, 4.3, mint)
      box(machine, s * 1.8, 1.10, 2.11, 1.82, 1.8, .17, mint)
      box(machine, s * .92, .86, 2.20, .07, 1.06, .12, brass)
      for (const z of [-2.1, 2.1]) {
        box(machine, s * 2.7, 4.15, z, .15, 4.3, .15, mint)
        box(machine, s * 2.69, 4.2, z + .083, .035, 3.85, .018, brass)
      }
      box(machine, s * 2.50, 5.94, 0, .07, .08, 4, steel)
    }
    box(machine, 0, 1.69, 2.11, 1.82, .62, .17, mint)
    box(machine, 0, .30, 2.11, 1.82, .20, .17, mint)
    box(machine, 0, 1.4, 2.2, 1.9, .06, .12, brass)
    box(machine, 0, .32, 2.65, 2.06, .10, 1.05, dark)
    box(machine, 0, .39, 3.13, 2.06, .10, .06, brass)
    for (const s of [-1, 1]) box(machine, s * 1.0, .4, 2.62, .06, .15, 1.1, brass)
    box(machine, 0, 1.20, .98, 1.7, 1.7, .10, dark)
    const ramp = box(machine, 0, .81, 1.85, 1.62, .12, 2.08, dark); ramp.rotation.x = .52
    for (const s of [-1, 1]) box(machine, s * .87, 1.2, 1.6, .12, 1.7, 1.4, dark)
    box(machine, 0, 2.00, -.48, 5.3, .10, 3.14, cream)
    for (const s of [-1, 1]) box(machine, s * 1.73, 2.00, 1.57, 1.84, .10, .96, cream)
    // Raised walls keep the initial pile outside the prize chute.
    box(machine, 0, FLOOR_Y + .29, 1.10, 1.7, .58, .09, mint)
    for (const s of [-1, 1]) box(machine, s * .85, FLOOR_Y + .29, 1.58, .09, .58, .96, mint)
    // Rim of the internal prize chute.
    for (const s of [-1, 1]) box(machine, s * .82, 2.65, 1.57, .045, .04, .96, brass)
    box(machine, 0, 2.65, 1.10, 1.74, .04, .045, brass)
    const arrow = label('↓', .45, .42, '#e5c88a', 150); arrow.position.set(0, 1.7, 2.207); machine.add(arrow)
    const deliveryLabel = label('PRIZE OUT', 1.25, .25, '#e5d9b8', 78); deliveryLabel.position.set(0, .63, 1.04); machine.add(deliveryLabel)
    const glass = new THREE.MeshPhysicalMaterial({ color: '#c7e0d9', metalness: .05, roughness: .08, transparent: true, opacity: .075, depthWrite: false, side: THREE.DoubleSide })
    for (const s of [-1, 1]) box(machine, s * 2.69, 4.05, 0, .025, 3.85, 4.15, glass).castShadow = false
    box(machine, 0, 4.05, -2.09, 5.25, 3.85, .025, glass).castShadow = false
    // The front glass is almost clear, keeping the plush and fingers unobstructed.
    box(machine, 0, 4.05, 2.09, 5.25, 3.85, .018, glass).castShadow = false
    box(machine, 0, 6.19, 0, 5.64, .47, 4.4, mint)
    box(machine, 0, 6.43, 0, 5.67, .035, 4.43, brass)
    const sign = label('THE PLUSH CLUB', 3.9, .33, '#eee8d7', 77); sign.position.set(0, 6.2, 2.21); machine.add(sign)
    const lamp = new THREE.MeshStandardMaterial({ color: '#fff8d6', emissive: '#fff3c1', emissiveIntensity: 2 })
    box(machine, 0, 5.96, 1.82, 4.8, .035, .07, lamp)
    box(machine, 0, 2.16, 2.16, 5.58, .20, .22, mint)
    box(machine, 0, 2.265, 2.18, 5.55, .024, .24, brass)
    for (const s of [-1, 1]) for (const z of [-1.85, 1.85]) box(machine, s * 2.35, .055, z, .35, .12, .35, dark)
    const plate = box(machine, 1.75, 1.26, 2.21, .48, .63, .045, dark)
    box(plate, 0, .13, .035, .28, .035, .02, steel)
    const emblem = label('12', .32, .22, '#d8b97a', 140); emblem.position.set(-1.8, 1.25, 2.21); machine.add(emblem)
  }
  private buildToyInstances() {
    const sphereLOD = new THREE.SphereGeometry(1, 16, 12)
    const groups = new Map<string, { geometry: THREE.BufferGeometry; material: THREE.Material; entries: { toy: number; local: THREE.Matrix4; index: number }[] }>()
    for (const toy of this.game.toys) {
      const plush = createPlush(toy.species); plush.updateMatrixWorld(true)
      plush.traverse(child => {
        if (!(child instanceof THREE.Mesh)) return
        const mat = child.material as THREE.Material
        const geometry = child.geometry instanceof THREE.SphereGeometry ? sphereLOD : child.geometry
        const key = `${geometry.uuid}-${mat.uuid}`
        if (!groups.has(key)) groups.set(key, { geometry, material: mat, entries: [] })
        const group = groups.get(key)!
        group.entries.push({ toy: toy.id, local: child.matrixWorld.clone(), index: group.entries.length })
      })
    }
    for (const group of groups.values()) {
      const mesh = new THREE.InstancedMesh(group.geometry, group.material, group.entries.length)
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false
      this.scene.add(mesh); this.batches.push({ mesh, entries: group.entries })
    }
  }
  private fitDistance() {
    const heightFit = 3.75 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))
    return Math.max(heightFit, 3.5 / (Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.aspect)) + 2.4
  }
  resize() {
    const { width, height } = this.host.getBoundingClientRect(); if (!width || !height) return
    this.camera.aspect = width / height; this.camera.updateProjectionMatrix(); this.renderer.setSize(width, height)
    const direction = this.camera.position.clone().sub(this.controls.target).normalize()
    if (direction.length() === 0) direction.set(0, .11, 1).normalize()
    this.camera.position.copy(this.controls.target).addScaledVector(direction, this.fitDistance()); this.controls.update()
  }
  front() { this.camera.position.set(0, 3.15 + this.fitDistance() * .13, this.fitDistance()); this.controls.target.set(0, 3.15, 0); this.controls.update() }
  render() {
    const { claw, openness } = this.game
    this.claw.position.set(claw.x, claw.y, claw.z)
    this.carriage.position.z = claw.z
    // Traveling trolley follows X, while its rail spans the whole bay.
    this.carriage.children[1]!.position.x = claw.x
    fitRod(this.cable, new THREE.Vector3(claw.x, 5.82, claw.z), new THREE.Vector3(claw.x, claw.y + .15, claw.z))
    this.fingers.forEach((finger, i) => {
      const points = fingerPoints(openness, i)
      fitRod(finger.rods[0]!, points[0]!, points[1]!); fitRod(finger.rods[1]!, points[1]!, points[2]!)
      finger.joints.forEach((joint, j) => joint.position.copy(points[j]!))
    })
    this.shadowMarker.position.set(claw.x, FLOOR_Y + .012, claw.z); this.shadowMarker.visible = this.game.phase === 'ready'
    const matrices = this.game.toys.map(toy => {
      if (toy.removed) return new THREE.Matrix4().makeScale(0, 0, 0)
      const p = toy.body.translation(), q = toy.body.rotation()
      this.bodyPosition.set(p.x, p.y, p.z); this.bodyRotation.set(q.x, q.y, q.z, q.w)
      const scale = toy.won && this.game.elapsed - toy.deliveredAt > 1.2 ? new THREE.Vector3(0, 0, 0) : this.unitScale
      return new THREE.Matrix4().compose(this.bodyPosition, this.bodyRotation, scale)
    })
    for (const batch of this.batches) {
      for (const entry of batch.entries) batch.mesh.setMatrixAt(entry.index, this.transform.multiplyMatrices(matrices[entry.toy]!, entry.local))
      batch.mesh.instanceMatrix.needsUpdate = true
    }
    this.controls.update(); this.renderer.shadowMap.needsUpdate = this.game.phase !== 'ready' || this.game.elapsed < .1
    this.renderer.render(this.scene, this.camera)
  }
}

/** Separate fitted camera uses the real model dimensions, never stretches the prize. */
export class PrizeRenderer {
  renderer: THREE.WebGLRenderer
  scene = new THREE.Scene()
  camera = new THREE.PerspectiveCamera(32, 1, .01, 30)
  controls: OrbitControls
  private host: HTMLElement
  private toy: THREE.Group | null = null
  private observer: ResizeObserver
  private size = new THREE.Vector3(1, 1, 1)
  constructor(host: HTMLElement) {
    this.host = host
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.1
    host.append(this.renderer.domElement); this.renderer.domElement.style.touchAction = 'none'
    litScene(this.scene, this.renderer)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.enablePan = false; this.controls.enableZoom = false; this.controls.enableDamping = true
    this.observer = new ResizeObserver(() => this.resize()); this.observer.observe(host)
  }
  show(species: number) {
    if (this.toy) {
      this.scene.remove(this.toy)
      this.toy.traverse(child => { if (child instanceof THREE.Mesh && child.geometry instanceof THREE.TubeGeometry) child.geometry.dispose(); if (child instanceof THREE.LineSegments) { child.geometry.dispose(); (child.material as THREE.Material).dispose() } })
    }
    this.toy = createPlush(species, true)
    const bounds = new THREE.Box3().setFromObject(this.toy), center = bounds.getCenter(new THREE.Vector3())
    bounds.getSize(this.size); this.toy.position.sub(center); this.scene.add(this.toy)
    this.controls.target.set(0, 0, 0); this.camera.position.set(0, 0, 3); this.resize()
  }
  resize() {
    const width = this.host.clientWidth, height = this.host.clientHeight; if (!width || !height) return
    this.renderer.setSize(width, height); this.camera.aspect = width / height; this.camera.updateProjectionMatrix()
    const distance = Math.max(this.size.y, this.size.x / this.camera.aspect) / (2 * Math.tan(THREE.MathUtils.degToRad(16))) * 1.25 + this.size.z / 2
    const direction = this.camera.position.clone().normalize()
    this.camera.position.copy(direction.multiplyScalar(distance)); this.controls.update(); this.render()
  }
  render() { this.controls.update(); this.renderer.render(this.scene, this.camera) }
}
