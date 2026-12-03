import * as THREE from 'three'

export const SPECIES = [
  { name: '양', english: 'Lamb', color: '#f1ebd5', accent: '#dec5aa' },
  { name: '토끼', english: 'Bunny', color: '#cdb589', accent: '#edd5c0' },
  { name: '펭귄', english: 'Penguin', color: '#292c2d', accent: '#edb748' },
  { name: '스패니얼', english: 'Spaniel', color: '#f0e7d1', accent: '#96542e' },
  { name: '늑대', english: 'Wolf', color: '#969792', accent: '#e5e4d9' },
  { name: '돼지', english: 'Piglet', color: '#e6a8b1', accent: '#c77988' },
  { name: '리트리버', english: 'Retriever', color: '#d6b77d', accent: '#b58e5b' },
  { name: '판다', english: 'Panda', color: '#e8e7d9', accent: '#292b2b' },
  { name: '보더콜리', english: 'Collie', color: '#292b2b', accent: '#f0efe5' },
  { name: '고양이', english: 'Tabby', color: '#d7974d', accent: '#ad632d' },
  { name: '코끼리', english: 'Elephant', color: '#a7aaa5', accent: '#d2d1c6' },
  { name: '오리', english: 'Duckling', color: '#f0df81', accent: '#e3a13e' },
] as const
export type Part = { p: [number, number, number]; s: [number, number, number]; color: string; tilt?: number; smooth?: boolean }
export const PLUSH_SCALE = 0.65
const ivory = '#f5eedc'

/** All features intersect their underlying head/body; one shared transform and rigid body. */
export function plushParts(species: number): Part[] {
  const { color, accent } = SPECIES[species % SPECIES.length]!
  const parts: Part[] = []
  const add = (p: Part['p'], s: Part['s'], c: string = color, tilt = 0, smooth = false) => parts.push({ p, s, color: c, tilt, smooth })
  add([0, 0, 0], [.34, .40, .27])
  add([0, .44, .015], [.37, .34, .29])
  add([0, -.03, .205], [.25, .30, .11], [0, 1, 2, 3, 4, 6, 7, 8, 9].includes(species) ? ivory : color)
  for (const side of [-1, 1]) {
    const limb = [2, 7].includes(species) ? '#292b2b' : color
    add([side * .32, .01, .015], [.145, .255, .16], limb, side * .36)
    add([side * .205, -.34, .14], [.19, .16, .23], [2, 11].includes(species) ? accent : limb)
    add([side * .205, -.355, .33], [.115, .09, .025], [2, 11].includes(species) ? accent : species === 7 ? '#383a37' : '#decdaf')
    if (species === 1) {
      add([side * .19, .87, .015], [.115, .33, .10], color, -side * .20)
      add([side * .19, .88, .095], [.065, .235, .025], '#d9b0a2', -side * .20)
    } else if ([3, 6].includes(species)) {
      add([side * .35, .40, -.01], [.16, .30, .15], accent, side * .18)
    } else if (species === 10) {
      add([side * .37, .44, -.005], [.25, .27, .095], color, -side * .22)
      add([side * .39, .44, .065], [.16, .19, .03], accent, -side * .22)
    } else if (species !== 2 && species !== 11) {
      const tall = [4, 8, 9].includes(species)
      add([side * .265, tall ? .72 : .69, -.01], [tall ? .135 : .16, tall ? .18 : .125, .105], species === 7 ? accent : color, -side * .45)
      add([side * .275, tall ? .735 : .71, .065], [.075, tall ? .105 : .06, .025], species === 0 ? accent : species === 7 ? '#363836' : '#d9b5a6', -side * .45)
    }
  }
  // Face markings follow the head surface, with muzzle overlapping the chin.
  if (species === 2) {
    for (const side of [-1, 1]) add([side * .145, .43, .20], [.175, .235, .085], ivory)
  } else if (species === 7) {
    for (const side of [-1, 1]) add([side * .15, .48, .247], [.105, .14, .035], accent, side * -.3)
  } else if ([3, 4, 8, 9].includes(species)) {
    add([0, .34, .22], [.25, .17, .10], ivory)
    if ([3, 8].includes(species)) add([0, .55, .265], [.095, .20, .035], ivory)
  }
  if (species === 5) {
    add([0, .335, .29], [.16, .11, .085], '#e8b4bd')
    for (const side of [-1, 1]) add([side * .06, .34, .368], [.018, .028, .009], accent, 0, true)
  } else if ([2, 11].includes(species)) {
    add([0, .345, .29], [.145, .065, .125], accent)
  } else if (species === 10) {
    add([0, .235, .265], [.095, .22, .10])
    add([0, .065, .31], [.09, .10, .105])
  } else {
    add([0, .32, .265], [.16, .12, .075], species === 0 ? '#f3d9c3' : ivory)
    add([0, .355, .338], [.065, .048, .025], species === 0 || species === 9 ? '#af7c74' : '#292b28', 0, true)
  }
  for (const side of [-1, 1]) {
    const z = species === 2 ? .282 : species === 7 ? .284 : .267
    add([side * .135, .49, z], [.032, .043, .025], '#191d1b', 0, true)
    add([side * .135 - .009, .505, z + .021], [.009, .012, .006], '#fffdf2', 0, true)
    if (species === 9) for (let i = 0; i < 3; i++) add([side * (.26 + i * .016), .43 + i * .058, .213 - i * .014], [.065, .014, .016], accent, side * -.35)
  }
  return parts
}

let fuzz: THREE.CanvasTexture | undefined
const materials = new Map<string, THREE.MeshStandardMaterial>()
const sphere = new THREE.SphereGeometry(1, 24, 16)
function fabricTexture() {
  if (fuzz) return fuzz
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#929292'; ctx.fillRect(0, 0, 128, 128)
  let seed = 77
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  for (let i = 0; i < 9000; i++) {
    const shade = Math.floor(70 + rand() * 150)
    ctx.strokeStyle = `rgb(${shade},${shade},${shade})`; ctx.lineWidth = .5
    const x = rand() * 128, y = rand() * 128
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + rand() * 2 - 1, y + 2 + rand() * 3); ctx.stroke()
  }
  fuzz = new THREE.CanvasTexture(canvas); fuzz.wrapS = fuzz.wrapT = THREE.RepeatWrapping; fuzz.repeat.set(3, 3)
  return fuzz
}
export function createPlush(species: number, detailed = false) {
  const group = new THREE.Group()
  for (const part of plushParts(species)) {
    const key = part.color + (part.smooth ? '-smooth' : '')
    let mat = materials.get(key)
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({ color: part.color, roughness: part.smooth ? .22 : .98, metalness: 0,
        ...(part.smooth ? {} : { bumpMap: fabricTexture(), bumpScale: .022 }) })
      materials.set(key, mat)
    }
    const mesh = new THREE.Mesh(sphere, mat)
    mesh.position.set(...part.p); mesh.scale.set(...part.s); mesh.rotation.z = part.tilt ?? 0
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
  }
  // Fine curved embroidery for the mouth is sewn into the protruding muzzle.
  if (![2, 5, 10, 11].includes(species)) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-.055, .292, .328), new THREE.Vector3(-.025, .275, .332),
      new THREE.Vector3(0, .29, .335), new THREE.Vector3(.025, .275, .332), new THREE.Vector3(.055, .292, .328),
    ])
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, .006, 5, false), new THREE.MeshStandardMaterial({ color: '#716054', roughness: 1 })))
  }
  if (detailed) group.add(createFur(species))
  group.scale.setScalar(PLUSH_SCALE)
  return group
}

/** Convex envelope includes ears, feet, and facial features for every orientation. */
export function plushHull(species: number) {
  const vertices: number[] = []
  for (const part of plushParts(species).filter(p => !p.smooth)) {
    for (let y = 0; y <= 6; y++) for (let a = 0; a < 12; a++) {
      const theta = y / 6 * Math.PI, phi = a / 12 * Math.PI * 2
      const x = Math.sin(theta) * Math.cos(phi) * part.s[0]
      const py = Math.cos(theta) * part.s[1]
      const z = Math.sin(theta) * Math.sin(phi) * part.s[2]
      const tilt = part.tilt ?? 0
      vertices.push((part.p[0] + x * Math.cos(tilt) - py * Math.sin(tilt)) * PLUSH_SCALE,
        (part.p[1] + x * Math.sin(tilt) + py * Math.cos(tilt)) * PLUSH_SCALE, (part.p[2] + z) * PLUSH_SCALE)
    }
  }
  return new Float32Array(vertices)
}


/** Short individual fibers for close-up prize inspection; rooted in the cloth surface. */
function createFur(species: number) {
  const positions: number[] = [], colors: number[] = []
  let seed = species + 187
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return (seed >>> 0) / 4294967296 }
  for (const part of plushParts(species).filter(p => !p.smooth && Math.min(...p.s) > .05)) {
    const surface = part.s[0] * part.s[1] + part.s[1] * part.s[2] + part.s[0] * part.s[2]
    const count = Math.round(surface * 5500)
    const color = new THREE.Color(part.color)
    for (let i = 0; i < count; i++) {
      const y = random() * 2 - 1, angle = random() * Math.PI * 2, radius = Math.sqrt(1 - y * y)
      const normal = new THREE.Vector3(radius * Math.cos(angle), y, radius * Math.sin(angle))
      const start = normal.clone().multiply(new THREE.Vector3(...part.s))
      const length = .006 + random() * .012
      const end = start.clone().addScaledVector(normal, length)
      const rotation = part.tilt ?? 0
      start.applyAxisAngle(new THREE.Vector3(0, 0, 1), rotation).add(new THREE.Vector3(...part.p))
      end.applyAxisAngle(new THREE.Vector3(0, 0, 1), rotation).add(new THREE.Vector3(...part.p))
      positions.push(...start.toArray(), ...end.toArray())
      const tint = color.clone().multiplyScalar(.78 + random() * .3)
      colors.push(tint.r, tint.g, tint.b, tint.r, tint.g, tint.b)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  return new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: .52, depthWrite: false }))
}
