import * as T from 'three'
import { BACKGROUNDS, BOTANICALS, VESSELS, newStem, type Arrangement, type Stem } from './model.ts'
import { disposeGeometry, makeBotanical, makeVessel, stemCurve } from './botanicals.ts'

function illuminate(scene: T.Scene, shadows: boolean) {
  scene.add(new T.HemisphereLight('#fff9ed', '#667262', 1.65))
  const key = new T.DirectionalLight('#fff1d8', 2.6)
  key.position.set(-4, 9, 6); key.castShadow = shadows
  key.shadow.mapSize.set(2048, 2048); key.shadow.camera.left = -6; key.shadow.camera.right = 6; key.shadow.camera.top = 8; key.shadow.camera.bottom = -4
  key.shadow.normalBias = .016; key.shadow.bias = -.0001; key.shadow.radius = 4
  scene.add(key)
  const fill = new T.DirectionalLight('#e9edf2', 1.2); fill.position.set(5, 3, -2); scene.add(fill)
}
export class IkebanaRenderer {
  readonly renderer: T.WebGLRenderer
  readonly scene = new T.Scene()
  readonly camera = new T.OrthographicCamera(-4, 4, 6.5, -1.5, .1, 70)
  readonly stems = new Map<string, T.Group>()
  private definitions = new Map<string, string>()
  private vase = new T.Group()
  private vesselId = ''
  private ground: T.Mesh
  private raycaster = new T.Raycaster()
  private width = 1
  private height = 1
  private frame = 0
  private active = true
  private orbit = 0
  private viewSpan = 7.6
  private viewCenter = new T.Vector2()
  readonly canvas: HTMLCanvasElement
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = T.PCFSoftShadowMap
    this.renderer.toneMapping = T.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1
    illuminate(this.scene, true)
    this.ground = new T.Mesh(new T.PlaneGeometry(200, 200), new T.MeshStandardMaterial({ color: '#f1f0ea', roughness: 1 }))
    this.ground.rotation.x = -Math.PI / 2; this.ground.position.y = -.025; this.ground.receiveShadow = true; this.scene.add(this.ground)
    this.viewCamera()
  }
  private viewCamera() {
    this.camera.position.set(Math.sin(this.orbit) * 13, 6.15, Math.cos(this.orbit) * 13)
    this.camera.lookAt(0, 2.85, 0); this.camera.updateMatrixWorld()
  }
  setOrbit(degrees: number) { this.orbit = degrees * Math.PI / 180; this.viewCamera(); this.requestRender() }
  resize(width: number, height: number) {
    if (!width || !height) return
    this.width = width; this.height = height; this.renderer.setSize(width, height, false)
    const span = Math.max(this.viewSpan, 5.7 / (width / height))
    this.camera.left = this.viewCenter.x - span * width / height / 2; this.camera.right = this.viewCenter.x + span * width / height / 2
    this.camera.top = this.viewCenter.y + span / 2; this.camera.bottom = this.viewCenter.y - span / 2
    this.camera.updateProjectionMatrix(); this.requestRender()
  }
  setActive(active: boolean) { this.active = active; if (!active) { cancelAnimationFrame(this.frame); this.frame = 0 } else this.requestRender() }
  fit() {
    const box = new T.Box3().setFromObject(this.vase)
    for (const group of this.stems.values()) box.union(new T.Box3().setFromObject(group))
    const corners: T.Vector3[] = []
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) corners.push(new T.Vector3(x, y, z).applyMatrix4(this.camera.matrixWorldInverse))
    const projected = new T.Box3().setFromPoints(corners), center = projected.getCenter(new T.Vector3()), size = projected.getSize(new T.Vector3())
    this.viewCenter.set(center.x, center.y); this.viewSpan = Math.max(size.y * 1.23, size.x * this.height / this.width * 1.23, 4)
    this.resize(this.width, this.height)
  }
  sync(arrangement: Arrangement) {
    const background = BACKGROUNDS.find(b => b.id === arrangement.background) ?? BACKGROUNDS[0]
    this.scene.background = new T.Color(background.color)
    ;(this.ground.material as T.MeshStandardMaterial).color.set(background.color)
    if (this.vesselId !== arrangement.vessel) {
      disposeGeometry(this.vase); this.scene.remove(this.vase)
      this.vase = makeVessel(arrangement.vessel); this.scene.add(this.vase); this.vesselId = arrangement.vessel
    }
    for (const [id, group] of this.stems) if (!arrangement.stems.some(s => s.id === id)) {
      this.scene.remove(group); disposeGeometry(group); this.stems.delete(id); this.definitions.delete(id)
    }
    const baseHeight = Number(this.vase.userData.height) - .09
    for (const stem of arrangement.stems) {
      const signature = [stem.botanical, stem.length, stem.size, stem.bend, stem.seed].join('|')
      if (this.definitions.get(stem.id) !== signature) {
        const previous = this.stems.get(stem.id)
        if (previous) { this.scene.remove(previous); disposeGeometry(previous) }
        const group = makeBotanical(stem); this.stems.set(stem.id, group); this.scene.add(group); this.definitions.set(stem.id, signature)
      }
      const group = this.stems.get(stem.id)!
      group.position.set(stem.x, baseHeight + stem.y, stem.depth)
      group.rotation.set(0, stem.turn * Math.PI / 180, -stem.angle * Math.PI / 180, 'ZYX')
      group.updateMatrixWorld(true)
    }
    this.requestRender()
  }
  requestRender() {
    if (!this.active || this.frame) return
    this.frame = requestAnimationFrame(() => { this.frame = 0; this.renderer.render(this.scene, this.camera) })
  }
  hit(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect()
    this.raycaster.setFromCamera(new T.Vector2((clientX - rect.left) / rect.width * 2 - 1, -(clientY - rect.top) / rect.height * 2 + 1), this.camera)
    return this.raycaster.intersectObjects([...this.stems.values()], true)[0]?.object.userData.stemId as string | undefined
  }
  worldAt(clientX: number, clientY: number, depth: number) {
    const rect = this.canvas.getBoundingClientRect()
    this.raycaster.setFromCamera(new T.Vector2((clientX - rect.left) / rect.width * 2 - 1, -(clientY - rect.top) / rect.height * 2 + 1), this.camera)
    const p = new T.Vector3()
    const plane = new T.Plane(new T.Vector3(0, 0, 1), -depth)
    return this.raycaster.ray.intersectPlane(plane, p) ?? p
  }
  handles(stem: Stem) {
    const group = this.stems.get(stem.id)!
    const project = (p: T.Vector3) => { p.applyMatrix4(group.matrixWorld).project(this.camera); return { x: (p.x + 1) * this.width / 2, y: (1 - p.y) * this.height / 2 } }
    return { base: project(new T.Vector3()), tip: project(stemCurve(stem).getPoint(1)) }
  }
  async exportPNG() {
    const width = 2400, height = 3000, oldPixel = this.renderer.getPixelRatio(), oldSize = this.renderer.getSize(new T.Vector2())
    const original = [this.camera.left, this.camera.right, this.camera.top, this.camera.bottom]
    const box = new T.Box3().setFromObject(this.vase)
    for (const group of this.stems.values()) box.union(new T.Box3().setFromObject(group))
    const center = box.getCenter(new T.Vector3())
    const corners: T.Vector3[] = []
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) corners.push(new T.Vector3(x, y, z).applyMatrix4(this.camera.matrixWorldInverse))
    const viewBox = new T.Box3().setFromPoints(corners), viewCenter = viewBox.getCenter(new T.Vector3()), viewSize = viewBox.getSize(new T.Vector3())
    const span = Math.max(viewSize.y * 1.25, viewSize.x * height / width * 1.25, 4)
    try {
      this.renderer.setPixelRatio(1); this.renderer.setSize(width, height, false)
      this.camera.left = viewCenter.x - span * width / height / 2; this.camera.right = viewCenter.x + span * width / height / 2
      this.camera.top = viewCenter.y + span / 2; this.camera.bottom = viewCenter.y - span / 2; this.camera.updateProjectionMatrix()
      this.renderer.render(this.scene, this.camera)
      const blob = await new Promise<Blob>((resolve, reject) => this.canvas.toBlob(b => b ? resolve(b) : reject(new Error('PNG 변환 실패')), 'image/png'))
      return { blob, center }
    } finally {
      this.renderer.setPixelRatio(oldPixel); this.renderer.setSize(oldSize.x, oldSize.y, false)
      ;[this.camera.left, this.camera.right, this.camera.top, this.camera.bottom] = original as [number, number, number, number]
      this.camera.updateProjectionMatrix(); this.requestRender()
    }
  }
}

// Thumbnails are renders of the same 3D geometry used by the editor.
export async function makeThumbnails(onReady: (id: string, image: string) => void) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setSize(150, 162); renderer.setPixelRatio(1); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1
  const scene = new T.Scene(); illuminate(scene, false)
  const camera = new T.OrthographicCamera(-2, 2, 2, -2, .1, 40)
  try {
    for (const item of [...BOTANICALS.map(b => ({ id: b.id, botanical: true })), ...VESSELS.map(v => ({ id: v.id, botanical: false }))]) {
      const group = item.botanical ? makeBotanical(newStem(item.id, { seed: .4, bend: .1 })) : makeVessel(item.id)
      scene.add(group)
      const box = new T.Box3().setFromObject(group), center = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3())
      const span = Math.max(size.y, size.x * 1.08, size.z * 1.2) * 1.25
      camera.left = -span * .5; camera.right = span * .5; camera.top = span * .54; camera.bottom = -span * .54; camera.updateProjectionMatrix()
      camera.position.copy(center).add(new T.Vector3(.3, item.botanical ? .8 : 3.8, 10)); camera.lookAt(center)
      renderer.render(scene, camera); onReady(item.id, renderer.domElement.toDataURL('image/png'))
      scene.remove(group); disposeGeometry(group)
      await new Promise<void>(resolve => setTimeout(resolve, 0))
    }
  } finally { renderer.dispose() }
}
