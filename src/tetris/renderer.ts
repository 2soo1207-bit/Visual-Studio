import * as THREE from 'three'
import { LCDScreen } from './lcd.ts'
import type { TetrisGame } from './model.ts'

export type TetrisKey = 'ArrowLeft' | 'ArrowRight' | 'ArrowDown' | 'ArrowUp' | 'Space' | 'Enter' | 'KeyR'

const buttonLabels: Record<TetrisKey, string> = {
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowDown: '↓',
  ArrowUp: '↑',
  Space: 'DROP',
  Enter: 'START',
  KeyR: 'RESET',
}

function roundedShape(width: number, height: number, radius: number) {
  const shape = new THREE.Shape()
  const x = -width / 2, y = -height / 2
  shape.moveTo(x + radius, y)
  shape.lineTo(x + width - radius, y); shape.quadraticCurveTo(x + width, y, x + width, y + radius)
  shape.lineTo(x + width, y + height - radius); shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height)
  shape.lineTo(x + radius, y + height); shape.quadraticCurveTo(x, y + height, x, y + height - radius)
  shape.lineTo(x, y + radius); shape.quadraticCurveTo(x, y, x + radius, y)
  return shape
}

function makeLabel(label: string) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const context = canvas.getContext('2d')!
  context.fillStyle = '#d9efff'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.font = `700 ${label.length > 3 ? 26 : 58}px Arial, sans-serif`
  context.fillText(label, 64, 66)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

export class TetrisRenderer {
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(33, 1, .1, 50)
  readonly renderer: THREE.WebGLRenderer
  readonly lcd: LCDScreen
  private readonly host: HTMLElement
  private readonly game: TetrisGame
  private readonly device = new THREE.Group()
  private readonly buttons = new Map<TetrisKey, THREE.Group>()
  private readonly raycaster = new THREE.Raycaster()
  private readonly pointer = new THREE.Vector2()
  private readonly resizeObserver: ResizeObserver
  private readonly screenTexture: THREE.CanvasTexture
  private readonly hitTargets: THREE.Object3D[] = []
  private drag: { id: number; x: number; y: number; moved: boolean } | null = null
  private pointerKey: TetrisKey | null = null
  private readonly initialRotation = new THREE.Euler(0, 0, 0)
  private readonly onButton: (key: TetrisKey, pressed: boolean) => void

  constructor(host: HTMLElement, game: TetrisGame, lcd: LCDScreen, onButton: (key: TetrisKey, pressed: boolean) => void) {
    this.host = host
    this.game = game
    this.lcd = lcd
    this.onButton = onButton
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.VSMShadowMap
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.2
    this.renderer.domElement.setAttribute('aria-label', '3D 테트리스 게임기. 방향키로 블록을 이동하고, 위쪽 화살표로 회전합니다. 드래그하여 게임기를 돌릴 수 있습니다.')
    this.renderer.domElement.tabIndex = 0
    this.renderer.domElement.style.touchAction = 'none'
    host.append(this.renderer.domElement)

    this.scene.background = new THREE.Color('#f2f1ec')
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#b9b4a3', 2.1))
    const keyLight = new THREE.DirectionalLight('#fff8e9', 3.1)
    keyLight.position.set(-5, 8, 9); keyLight.castShadow = true
    keyLight.shadow.mapSize.set(1024, 1024)
    keyLight.shadow.camera.left = -7; keyLight.shadow.camera.right = 7
    keyLight.shadow.camera.top = 9; keyLight.shadow.camera.bottom = -9
    keyLight.shadow.blurSamples = 8
    keyLight.shadow.normalBias = .035
    this.scene.add(keyLight)
    const fillLight = new THREE.DirectionalLight('#d9e7ff', 1.2)
    fillLight.position.set(6, 2, 4); this.scene.add(fillLight)

    const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ color: '#202018', opacity: .16 }))
    backdrop.position.z = -1.05; backdrop.receiveShadow = true; this.scene.add(backdrop)

    const shell = new THREE.Mesh(
      new THREE.ExtrudeGeometry(roundedShape(5.55, 8.35, .58), {
        depth: .48, bevelEnabled: true, bevelSegments: 5, steps: 1, bevelSize: .11, bevelThickness: .1,
      }),
      new THREE.MeshPhysicalMaterial({ color: '#f4c928', roughness: .24, metalness: .02, clearcoat: .72, clearcoatRoughness: .19 }),
    )
    shell.position.z = -.55; shell.castShadow = true; shell.receiveShadow = true
    this.device.add(shell)

    const face = new THREE.Mesh(
      new THREE.ShapeGeometry(roundedShape(5.22, 8.03, .48)),
      new THREE.MeshStandardMaterial({ color: '#ffd83f', roughness: .3 }),
    )
    face.position.z = .14; face.castShadow = true; this.device.add(face)

    const bezel = new THREE.Mesh(
      new THREE.ShapeGeometry(roundedShape(4.62, 5.67, .3)),
      new THREE.MeshStandardMaterial({ color: '#947c2e', roughness: .52 }),
    )
    bezel.position.set(0, .88, .16); this.device.add(bezel)
    const screenFrame = new THREE.Mesh(
      new THREE.ShapeGeometry(roundedShape(4.48, 5.53, .24)),
      new THREE.MeshStandardMaterial({ color: '#35382d', roughness: .42 }),
    )
    screenFrame.position.set(0, .88, .18); this.device.add(screenFrame)
    this.screenTexture = new THREE.CanvasTexture(lcd.canvas)
    this.screenTexture.colorSpace = THREE.SRGBColorSpace
    this.screenTexture.minFilter = THREE.LinearFilter
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(4.34, 5.32),
      new THREE.MeshBasicMaterial({ map: this.screenTexture, toneMapped: false }),
    )
    screen.position.set(0, .88, .195); this.device.add(screen)

    this.addButton('ArrowLeft', -1.52, -2.55, .38)
    this.addButton('ArrowRight', -.66, -2.55, .38)
    this.addButton('ArrowUp', -1.09, -2.12, .38)
    this.addButton('ArrowDown', -1.09, -2.98, .38)
    this.addButton('Space', 1.05, -2.5, .45)
    this.addButton('Enter', 1.88, -2.13, .32)
    this.addButton('KeyR', 1.91, -2.93, .32)

    const startText = this.addSmallText('START', 1.88, -1.64, .29)
    const resetText = this.addSmallText('RESET', 1.91, -3.38, .29)
    this.device.add(startText, resetText)
    this.device.position.y = -.65
    this.scene.add(this.device)

    this.camera.position.set(0, 0, 15)
    this.camera.lookAt(0, 0, 0)
    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(host)
    this.resize()
    this.bindPointer()
  }

  private addButton(key: TetrisKey, x: number, y: number, radius: number) {
    const group = new THREE.Group()
    group.position.set(x, y, .32)
    const side = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius * 1.08, .22, 40, 1),
      new THREE.MeshStandardMaterial({ color: '#125394', roughness: .3, metalness: .04 }),
    )
    side.rotation.x = Math.PI / 2; side.position.z = .025; side.castShadow = true
    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * .94, radius, .12, 40, 1),
      new THREE.MeshPhysicalMaterial({ color: '#2589df', roughness: .23, metalness: .02, clearcoat: .8 }),
    )
    top.rotation.x = Math.PI / 2; top.position.z = .11; top.castShadow = true
    const labelTexture = makeLabel(buttonLabels[key])
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(radius * 1.35, radius * 1.35),
      new THREE.MeshBasicMaterial({ map: labelTexture, transparent: true, depthWrite: false, toneMapped: false }),
    )
    label.position.z = .176
    group.add(side, top, label)
    group.userData.key = key
    this.device.add(group)
    this.buttons.set(key, group)
    this.hitTargets.push(top)
  }

  private addSmallText(text: string, x: number, y: number, size: number) {
    const texture = makeLabel(text)
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size * 1.8, size * .5), new THREE.MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false }))
    mesh.position.set(x, y, .15)
    return mesh
  }

  private bindPointer() {
    const canvas = this.renderer.domElement
    canvas.addEventListener('pointerdown', this.onPointerDown)
    canvas.addEventListener('pointermove', this.onPointerMove)
    canvas.addEventListener('pointerup', this.onPointerUp)
    canvas.addEventListener('pointercancel', this.onPointerUp)
    canvas.addEventListener('lostpointercapture', this.onPointerUp)
    canvas.addEventListener('dblclick', this.onDoubleClick)
  }

  private hitButton(event: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect()
    this.pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(this.pointer, this.camera)
    const hit = this.raycaster.intersectObjects(this.hitTargets, false)[0]?.object
    return hit?.parent?.userData.key as TetrisKey | undefined
  }

  private onPointerDown = (event: PointerEvent) => {
    if (!event.isPrimary || (event.button !== 0 && event.pointerType === 'mouse')) return
    this.renderer.domElement.focus({ preventScroll: true })
    const key = this.hitButton(event)
    this.renderer.domElement.setPointerCapture(event.pointerId)
    if (key) {
      this.pointerKey = key
      this.onButton(key, true)
      return
    }
    this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false }
  }

  private onPointerMove = (event: PointerEvent) => {
    if (!this.drag || this.drag.id !== event.pointerId) return
    const dx = event.clientX - this.drag.x, dy = event.clientY - this.drag.y
    if (Math.abs(dx) + Math.abs(dy) > 2) this.drag.moved = true
    this.drag.x = event.clientX; this.drag.y = event.clientY
    this.device.rotation.y = THREE.MathUtils.clamp(this.device.rotation.y + dx * .008, -.46, .46)
    this.device.rotation.x = THREE.MathUtils.clamp(this.device.rotation.x + dy * .008, -.4, .4)
  }

  private onPointerUp = (event: PointerEvent) => {
    if (this.pointerKey) {
      this.onButton(this.pointerKey, false)
      this.pointerKey = null
    }
    if (this.drag?.id === event.pointerId) this.drag = null
  }

  private onDoubleClick = () => this.front()

  setButtonPressed(key: TetrisKey, isPressed: boolean) {
    const button = this.buttons.get(key)
    if (!button) return
    if (isPressed) {
      button.position.z = .23
    } else {
      button.position.z = .32
    }
    const top = button.children[1]
    if (top instanceof THREE.Mesh && top.material instanceof THREE.MeshPhysicalMaterial) {
      top.material.emissive.set(isPressed ? '#114a72' : '#000000')
      top.material.emissiveIntensity = isPressed ? .45 : 0
    }
  }

  front() {
    this.device.rotation.set(this.initialRotation.x, this.initialRotation.y, this.initialRotation.z)
  }

  render(seconds: number, sound: boolean) {
    this.lcd.draw(this.game, seconds, sound)
    this.screenTexture.needsUpdate = true
    this.renderer.render(this.scene, this.camera)
  }

  resize() {
    const width = Math.max(1, this.host.clientWidth), height = Math.max(1, this.host.clientHeight)
    this.renderer.setSize(width, height)
    this.camera.aspect = width / height
    this.camera.position.z = Math.max(18.5, 9.5 / this.camera.aspect)
    if (width <= 700) {
      const portrait = height > width * 1.15
      this.device.scale.setScalar(portrait ? .62 : .78)
      this.device.position.x = portrait ? -1.25 : -2.7
    } else {
      this.device.scale.setScalar(1)
      this.device.position.x = 0
    }
    this.camera.updateProjectionMatrix()
  }

  dispose() {
    const canvas = this.renderer.domElement
    canvas.removeEventListener('pointerdown', this.onPointerDown)
    canvas.removeEventListener('pointermove', this.onPointerMove)
    canvas.removeEventListener('pointerup', this.onPointerUp)
    canvas.removeEventListener('pointercancel', this.onPointerUp)
    canvas.removeEventListener('lostpointercapture', this.onPointerUp)
    canvas.removeEventListener('dblclick', this.onDoubleClick)
    this.resizeObserver.disconnect()
    this.screenTexture.dispose()
    this.renderer.dispose()
    canvas.remove()
  }
}
