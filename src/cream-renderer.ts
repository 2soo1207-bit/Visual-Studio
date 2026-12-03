import * as THREE from 'three'
import { buildServeGeometry, CREAM_CAMERA_COS, CREAM_CAMERA_TILT } from './cream-geometry.ts'
import { ICE_WORLD, type SoftServeGame } from './soft-serve-model.ts'
import { ICE_FLAVORS, type IceFlavor } from './ice-flavors.ts'

export class CreamRenderer {
  private renderer: THREE.WebGLRenderer | null = null
  private surface: HTMLCanvasElement | null = null
  private scene = new THREE.Scene()
  private camera = new THREE.OrthographicCamera(-250, 250, ICE_WORLD.rimY, ICE_WORLD.rimY - ICE_WORLD.height, 0.1, 2000)
  private body = new THREE.Group()
  private coil: THREE.Mesh | null = null
  private core: THREE.Mesh | null = null
  private streams: THREE.Group[] = []
  private shapeKey = ''
  private material = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.68, metalness: 0 })
  private coreMaterial = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.85, metalness: 0 })
  private streamMaterials = Object.fromEntries(Object.entries(ICE_FLAVORS).map(([id, flavor]) => [id, new THREE.MeshStandardMaterial({ color: flavor.color, roughness: 0.68, metalness: 0 })])) as Record<IceFlavor, THREE.MeshStandardMaterial>
  private streamGeometry: THREE.CylinderGeometry
  private capGeometry = new THREE.SphereGeometry(12.4, 24, 16)
  private fallback = document.createElement('canvas')
  private fallbackKey = ''
  private worldWidth = ICE_WORLD.width
  private shadowLight: THREE.DirectionalLight
  private lightDirection = new THREE.Vector3(-0.5, 0.75, 0.6).normalize()

  constructor() {
    this.camera.position.set(0, Math.sin(CREAM_CAMERA_TILT) * 1050, Math.cos(CREAM_CAMERA_TILT) * 1050)
    this.camera.lookAt(0, 0, 0)
    this.camera.updateMatrixWorld()
    this.scene.add(this.body)
    this.scene.add(new THREE.HemisphereLight('#fffaf0', '#a28c64', 1.6))
    const key = new THREE.DirectionalLight('#fff9ec', 3.1)
    this.shadowLight = key
    key.position.set(-220, 450, 450)
    key.target.position.set(0, 180, 0)
    key.castShadow = true
    key.shadow.mapSize.set(1024, 1024)
    key.shadow.camera.left = -180; key.shadow.camera.right = 180
    key.shadow.camera.top = 280; key.shadow.camera.bottom = -280
    key.shadow.camera.near = 1; key.shadow.camera.far = 1500
    key.shadow.bias = -0.00025; key.shadow.normalBias = 0.3; key.shadow.radius = 3
    this.scene.add(key, key.target)
    const fill = new THREE.DirectionalLight('#e8f1ff', 0.65)
    fill.position.set(250, 180, 400)
    this.scene.add(fill)

    const canvas = document.createElement('canvas')
    const context = canvas.getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true })
    if (context) {
      this.surface = canvas
      canvas.className = 'ice-cream-layer'
      canvas.setAttribute('aria-hidden', 'true')
      this.renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true, preserveDrawingBuffer: true })
      this.renderer.setClearColor(0x000000, 0)
      this.renderer.outputColorSpace = THREE.SRGBColorSpace
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping
      this.renderer.toneMappingExposure = 1.06
      this.renderer.shadowMap.enabled = true
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
      canvas.addEventListener('webglcontextlost', (event) => { event.preventDefault(); canvas.hidden = true; this.renderer = null })
    }
    this.streamGeometry = new THREE.CylinderGeometry(12.4, 12.4, 1, 36, 1, false)
    const positions = this.streamGeometry.getAttribute('position')
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i), z = positions.getZ(i)
      const factor = 1 + 0.085 * Math.cos(Math.atan2(z, x) * 6)
      positions.setXYZ(i, x * factor, positions.getY(i), z * factor)
    }
    this.streamGeometry.computeVertexNormals()
    this.fallback.width = ICE_WORLD.width * 2
    this.fallback.height = ICE_WORLD.height * 2
  }

  mount(board: HTMLElement) { if (this.surface) board.append(this.surface) }

  resize(quality: number, scale = 1, left = 0, top = 0, worldWidth = ICE_WORLD.width) {
    this.worldWidth = worldWidth
    this.camera.left = -worldWidth / 2
    this.camera.right = worldWidth / 2
    this.camera.updateProjectionMatrix()
    const width = Math.ceil(worldWidth * 2)
    if (this.fallback.width !== width) { this.fallback.width = width; this.fallbackKey = '' }
    if (!this.renderer) return
    this.renderer.setPixelRatio(Math.min(2, Math.max(0.7, quality)))
    this.renderer.setSize(worldWidth, ICE_WORLD.height, false)
    if (this.surface) {
      this.surface.style.width = `${worldWidth * scale}px`
      this.surface.style.height = `${ICE_WORLD.height * scale}px`
      this.surface.style.left = `${left - (worldWidth - ICE_WORLD.width) * scale / 2}px`
      this.surface.style.top = `${top}px`
    }
  }

  private updateBody(game: SoftServeGame) {
    const key = `${game.knots.length}:${game.height.toFixed(2)}:${game.pouring}`
    if (key === this.shapeKey) return
    this.shapeKey = key
    for (const mesh of [this.coil, this.core]) if (mesh) { this.body.remove(mesh); mesh.geometry.dispose() }
    this.coil = this.core = null
    if (!game.knots.length) return
    const shapes = buildServeGeometry(game.knots, game.height, game.pouring)
    this.coil = new THREE.Mesh(shapes.coil, this.material)
    this.core = new THREE.Mesh(shapes.core, this.coreMaterial)
    for (const mesh of [this.coil, this.core]) { mesh.castShadow = true; mesh.receiveShadow = true; this.body.add(mesh) }
  }

  private updateStreams(game: SoftServeGame) {
    const drops = [...game.drops].sort((a, b) => a.y - b.y)
    const groups: { start: number; end: number; flavor: IceFlavor }[] = []
    for (const drop of drops) {
      const last = groups[groups.length - 1]
      if (last && drop.y - last.end < 35 && last.flavor === drop.flavor) last.end = drop.y
      else groups.push({ start: drop.y, end: drop.y + 1, flavor: drop.flavor })
    }
    if (game.pouring && groups[0] && groups[0].start < ICE_WORLD.nozzleY + 35) groups[0].start = ICE_WORLD.nozzleY
    for (let i = 0; i < groups.length; i++) {
      if (!this.streams[i]) {
        const group = new THREE.Group()
        const material = this.streamMaterials[groups[i]!.flavor]
        group.add(new THREE.Mesh(this.streamGeometry, material), new THREE.Mesh(this.capGeometry, material), new THREE.Mesh(this.capGeometry, material))
        for (const child of group.children) { const mesh = child as THREE.Mesh; mesh.castShadow = true; mesh.receiveShadow = true }
        this.scene.add(group)
        this.streams.push(group)
      }
      const group = this.streams[i]!
      const line = groups[i]!
      if (group.userData.flavor !== line.flavor) {
        group.userData.flavor = line.flavor
        for (const child of group.children) (child as THREE.Mesh).material = this.streamMaterials[line.flavor]
      }
      const top = (ICE_WORLD.rimY - line.start) / CREAM_CAMERA_COS
      const bottom = (ICE_WORLD.rimY - line.end) / CREAM_CAMERA_COS
      group.visible = true
      group.children[0]!.position.y = (top + bottom) / 2
      group.children[0]!.scale.y = Math.max(0.1, top - bottom)
      group.children[1]!.position.y = top
      group.children[1]!.visible = line.start > ICE_WORLD.nozzleY + 8
      group.children[2]!.position.y = bottom
    }
    for (let i = groups.length; i < this.streams.length; i++) this.streams[i]!.visible = false
  }

  draw(ctx: CanvasRenderingContext2D, game: SoftServeGame) {
    this.updateBody(game)
    this.updateStreams(game)
    const fallen = game.phase === 'fallen'
    const x = fallen ? game.fallOriginX + game.fallTime * 85 * game.fallDirection : game.coneX
    const y = fallen ? game.fallOriginY + game.fallTime ** 2 * 190 : game.coneY
    this.body.position.set(x - ICE_WORLD.nozzleX, (ICE_WORLD.rimY - y) / CREAM_CAMERA_COS, 0)
    this.body.rotation.z = -Math.atan(game.lean / Math.max(30, game.height)) - (fallen ? game.fallTime * 1.1 * game.fallDirection : 0)
    this.shadowLight.position.set(this.body.position.x - 220, this.body.position.y + 450, 450)
    this.shadowLight.target.position.set(this.body.position.x, this.body.position.y + 180, 0)
    if (this.renderer) {
      this.renderer.render(this.scene, this.camera)
    } else this.drawFallback(ctx, game)
  }

  /** The same 3D mesh remains visible on devices without WebGL, using depth-sorted faces. */
  private drawFallback(ctx: CanvasRenderingContext2D, game: SoftServeGame) {
    if (this.fallbackKey !== this.shapeKey) {
      this.fallbackKey = this.shapeKey
      const paint = this.fallback.getContext('2d')!
      paint.setTransform(2, 0, 0, 2, 0, 0)
      paint.clearRect(0, 0, this.worldWidth, ICE_WORLD.height)
      const faces: { points: number[]; depth: number; color: string }[] = []
      const point = new THREE.Vector3(), normal = new THREE.Vector3()
      const shade = new THREE.Color()
      for (const mesh of [this.core, this.coil]) {
        if (!mesh) continue
        const positions = mesh.geometry.getAttribute('position'), normals = mesh.geometry.getAttribute('normal'), colors = mesh.geometry.getAttribute('color'), indices = mesh.geometry.getIndex()!
        const vertices: { x: number; y: number; z: number; light: number; r: number; g: number; b: number }[] = []
        for (let i = 0; i < positions.count; i++) {
          point.fromBufferAttribute(positions, i).project(this.camera)
          normal.fromBufferAttribute(normals, i)
          vertices.push({ x: (point.x + 1) * this.worldWidth / 2, y: (1 - point.y) * 350, z: point.z, light: 0.67 + Math.max(0, normal.dot(this.lightDirection)) * 0.33, r: colors.getX(i), g: colors.getY(i), b: colors.getZ(i) })
        }
        for (let i = 0; i < indices.count; i += 3) {
          const a = vertices[indices.getX(i)]!, b = vertices[indices.getX(i + 1)]!, c = vertices[indices.getX(i + 2)]!
          const brightness = (a.light + b.light + c.light) / 3
          shade.setRGB((a.r + b.r + c.r) / 3, (a.g + b.g + c.g) / 3, (a.b + b.b + c.b) / 3).multiplyScalar(brightness)
          faces.push({ points: [a.x, a.y, b.x, b.y, c.x, c.y], depth: (a.z + b.z + c.z) / 3, color: shade.getStyle() })
        }
      }
      faces.sort((a, b) => b.depth - a.depth)
      paint.lineWidth = 0.4
      for (const face of faces) {
        paint.fillStyle = paint.strokeStyle = face.color
        const p = face.points
        paint.beginPath(); paint.moveTo(p[0]!, p[1]!); paint.lineTo(p[2]!, p[3]!); paint.lineTo(p[4]!, p[5]!); paint.closePath(); paint.fill(); paint.stroke()
      }
    }
    for (const group of this.streams) {
      if (!group.visible) continue
      const top = ICE_WORLD.rimY - group.children[1]!.position.y * CREAM_CAMERA_COS
      const bottom = ICE_WORLD.rimY - group.children[2]!.position.y * CREAM_CAMERA_COS
      const gradient = ctx.createLinearGradient(237, 0, 263, 0)
      const flavor = ICE_FLAVORS[group.userData.flavor as IceFlavor]
      for (const [offset, color] of [[0, flavor.shadow], [0.2, flavor.color], [0.42, flavor.highlight], [0.62, flavor.color], [0.78, flavor.highlight], [1, flavor.shadow]] as const) gradient.addColorStop(offset, color)
      ctx.fillStyle = gradient; ctx.beginPath(); ctx.roundRect(237, top - 8, 26, Math.max(16, bottom - top + 16), 12); ctx.fill()
    }
    ctx.save()
    ctx.translate(game.phase === 'fallen' ? game.fallOriginX : game.coneX, game.phase === 'fallen' ? game.fallOriginY : game.coneY)
    if (game.phase === 'fallen') { ctx.translate(game.fallTime * 85 * game.fallDirection, game.fallTime ** 2 * 190); ctx.rotate(game.fallTime * 1.1 * game.fallDirection) }
    ctx.rotate(-this.body.rotation.z * (game.phase === 'fallen' ? 0 : 1))
    ctx.drawImage(this.fallback, -this.worldWidth / 2, -ICE_WORLD.rimY, this.worldWidth, ICE_WORLD.height)
    ctx.restore()
  }
}
