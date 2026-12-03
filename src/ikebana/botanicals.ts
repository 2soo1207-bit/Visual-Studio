import * as T from 'three'
import { BOTANICALS, VESSELS, type Stem } from './model.ts'

const materials = new Map<string, T.MeshStandardMaterial>()
function mat(color: string, roughness = .57, metalness = 0) {
  const key = `${color}-${roughness}-${metalness}`
  if (!materials.has(key)) materials.set(key, new T.MeshStandardMaterial({ color, roughness, metalness, side: T.DoubleSide }))
  return materials.get(key)!
}
const plantMaterial = new T.MeshStandardMaterial({ vertexColors: true, roughness: .62, side: T.DoubleSide })
function mesh(geometry: T.BufferGeometry, material: T.Material) {
  const result = new T.Mesh(geometry, material)
  result.castShadow = true; result.receiveShadow = true
  return result
}
export function tube(points: T.Vector3[], radius: number, color: string, segments = 32) {
  return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points), segments, radius, 6, false), mat(color))
}
function ball(group: T.Group, at: T.Vector3, radius: number, color: string, scale?: T.Vector3) {
  const m = mesh(new T.SphereGeometry(radius, 12, 10), mat(color, .43))
  m.position.copy(at); if (scale) m.scale.copy(scale); group.add(m); return m
}
function surface(uSteps: number, vSteps: number, point: (u: number, v: number) => T.Vector3, color: (u: number, v: number) => T.Color) {
  const vertices: number[] = [], colors: number[] = [], indices: number[] = []
  for (let j = 0; j <= vSteps; j++) for (let i = 0; i <= uSteps; i++) {
    const u = i / uSteps, v = j / vSteps, p = point(u, v), c = color(u, v)
    vertices.push(p.x, p.y, p.z); colors.push(c.r, c.g, c.b)
    if (i < uSteps && j < vSteps) { const a = j * (uSteps + 1) + i; indices.push(a, a + 1, a + uSteps + 1, a + 1, a + uSteps + 2, a + uSteps + 1) }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3)); g.setAttribute('color', new T.Float32BufferAttribute(colors, 3)); g.setIndex(indices); g.computeVertexNormals()
  const result = mesh(g, plantMaterial)
  // Thin, double-sided petals have no thickness to receive their own shadow.
  result.receiveShadow = false
  return result
}
function petal(color: string, length: number, width: number, cup: number, ruffle = .025) {
  const base = new T.Color(color), pale = base.clone().lerp(new T.Color('#fff5db'), .28), dark = base.clone().multiplyScalar(.63)
  return surface(12, 22, (u, v) => {
    const side = u * 2 - 1
    const w = width * Math.pow(Math.sin(Math.PI * v), .72) * (1 + .06 * Math.sin(v * 28))
    return new T.Vector3(side * w, length * v, cup * v * v + side * side * width * .28 * Math.sin(Math.PI * v) + Math.sin(u * 26 + v * 16) * ruffle * Math.sin(v * Math.PI) * Math.pow(Math.abs(side), 1.5))
  }, (u, v) => {
    const vein = Math.pow(Math.abs(Math.sin((u - .5) * 76 + v * 6)), 20) * .1
    return dark.clone().lerp(base, Math.min(1, v * 2.6 + .28)).lerp(pale, Math.abs(u - .5) * .6 + vein)
  })
}
function leaf(length: number, width: number, color: string, split = false, curl = .15) {
  const g = new T.Group(), base = new T.Color(color), light = base.clone().lerp(new T.Color('#b1b779'), .28)
  const p = (u: number, v: number) => {
    const side = u * 2 - 1
    let w = Math.pow(Math.sin(Math.PI * v), .72) * width
    if (split) w *= 1 - .71 * Math.pow(Math.max(0, Math.sin(v * 32)), 10) * (v < .85 ? 1 : 0)
    return new T.Vector3(side * w, length * v, Math.sin(v * Math.PI) * curl + side * side * width * .22 + Math.sin(v * 31) * .008)
  }
  g.add(surface(10, 34, p, (u, v) => base.clone().lerp(light, .2 + .3 * Math.sin(u * Math.PI) + .07 * Math.sin(v * 100 + u * 26))))
  const veinColor = new T.Color(color).lerp(new T.Color('#a2ad70'), .36).getStyle()
  g.add(tube(Array.from({ length: 20 }, (_, i) => p(.5, i / 19)), .007, veinColor, 22))
  for (let i = 2; i < 9; i++) for (const side of [0, 1]) g.add(tube([p(.5, i / 11), p(.5 + (side ? .22 : -.22), (i + .5) / 11), p(side ? .95 : .05, (i + .8) / 11)], .0025, veinColor, 10))
  return g
}
function radialFlower(form: string, color: string, seed: number) {
  const g = new T.Group()
  const dense = ['rose', 'dahlia', 'chrysanthemum'].includes(form)
  const layers = form === 'rose' ? 6 : dense ? 4 : form === 'gerbera' ? 3 : 1
  for (let layer = 0; layer < layers; layer++) {
    const count = form === 'rose' ? 7 + layer * 2 : dense ? 16 + layer * 5 : form === 'gerbera' ? 25 : form === 'iris' ? 3 : 6
    const length = dense ? .16 + layer * .09 : form === 'gerbera' ? .39 - layer * .035 : .59
    for (let i = 0; i < count; i++) {
      const angle = i / count * Math.PI * 2 + layer * .31 + seed
      const width = form === 'chrysanthemum' || form === 'gerbera' ? .052 : form === 'iris' ? .22 : dense ? .105 : .16
      const p = petal(color, length * (1 + .06 * Math.sin(i * 7)), width, dense ? .12 - layer * .07 : -.16, dense ? .018 : .032)
      p.rotation.z = angle; p.position.set(Math.sin(-angle) * .035 * layer, Math.cos(angle) * .035 * layer, .12 - layer * .035)
      g.add(p)
      if (form === 'iris') { const upright = petal('#aaa0bc', .45, .105, .3); upright.rotation.z = angle + .7; g.add(upright) }
    }
  }
  if (!dense || form === 'chrysanthemum') {
    ball(g, new T.Vector3(0, 0, .08), form === 'gerbera' ? .135 : .065, '#a18a42', new T.Vector3(1, 1, .5))
    const grains = form === 'small' ? 8 : 70
    for (let i = 0; i < grains; i++) { const a = i * 2.39996, r = Math.sqrt(i / grains) * (form === 'gerbera' ? .13 : .06); ball(g, new T.Vector3(Math.cos(a) * r, Math.sin(a) * r, .12 + (1 - r) * .02), .011, i % 3 ? '#c4ad61' : '#6d6236') }
  }
  if (form === 'lily') for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2, p = new T.Vector3(Math.cos(a) * .19, Math.sin(a) * .18, .29)
    g.add(tube([new T.Vector3(), p.clone().multiplyScalar(.55), p], .009, '#8c9a57', 12)); ball(g, p, .035, '#87603c', new T.Vector3(1, .5, .6))
  }
  return g
}
function anthurium(color: string) {
  const g = new T.Group(), base = new T.Color(color), ivory = new T.Color('#d9d5ac')
  const p = (u: number, v: number) => {
    const a = u * Math.PI * 2
    const x = Math.pow(Math.sin(a), 3) * .58
    const y = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 17 * .65
    return new T.Vector3(x * v, y * v + .13, -.1 * v * v + x * x * .28 + Math.sin(a * 22) * .004 * v)
  }
  g.add(surface(80, 20, p, (u, v) => base.clone().lerp(ivory, .08 + Math.pow(Math.sin(u * Math.PI), 2) * .18 + (1 - v) * .14)))
  for (let i = 0; i < 18; i++) { const vein = tube([p(i / 18, .08).add(new T.Vector3(0, 0, .005)), p((i + .2) / 18, .5).add(new T.Vector3(0, 0, .008)), p((i + .4) / 18, .95).add(new T.Vector3(0, 0, .004))], .002, '#ad9290', 15); vein.castShadow = false; g.add(vein) }
  g.add(tube([new T.Vector3(0, -.15, .03), new T.Vector3(.08, .11, .17), new T.Vector3(.16, .4, .2)], .042, '#8b3449', 20))
  for (let i = 0; i < 65; i++) { const y = i / 65; ball(g, new T.Vector3(.16 * y + Math.cos(i * 2.4) * .035, -.15 + y * .55, .04 + y * .16 + Math.sin(i * 2.4) * .035), .009, '#c38c77') }
  g.rotation.z = -.16; g.rotation.x = -.14
  return g
}
function calla(color: string) {
  const g = new T.Group(), base = new T.Color(color), pale = new T.Color(color === '#643142' ? '#b79a86' : '#e6e0b5')
  g.add(surface(56, 32, (u, v) => {
    const a = u * Math.PI * 2 - .6, radius = .045 + .26 * Math.pow(v, 1.3)
    return new T.Vector3(Math.sin(a) * radius, v * (.7 + .49 * Math.pow((1 + Math.cos(a)) / 2, 2)) - .25, Math.cos(a) * radius + .12 * v * v)
  }, (u, v) => base.clone().lerp(pale, Math.pow(v, 15) * .55 + .03 * (1 + Math.sin(u * 120)) * v)))
  g.add(tube([new T.Vector3(0, -.2, 0), new T.Vector3(0, .05, .03), new T.Vector3(.03, .4, .07)], .036, color === '#643142' ? '#bca160' : '#d2b957', 16))
  g.rotation.x = .4; g.rotation.z = -.12
  return g
}
function tulip(color: string) {
  const g = new T.Group(), base = new T.Color(color), pale = new T.Color('#eed7b2')
  for (let k = 0; k < 6; k++) {
    const a = k * Math.PI / 3, inner = k % 2 === 0
    const pet = surface(16, 26, (u, v) => {
      const theta = a + (u - .5) * 1.7, r = (.04 + .25 * Math.pow(Math.sin(v * Math.PI), .7)) * (inner ? .94 : 1)
      return new T.Vector3(Math.cos(theta) * r, v * .74 - Math.pow(Math.abs(u - .5) * 2, 2) * .07 * v, Math.sin(theta) * r + Math.sin(v * Math.PI) * .006 * Math.sin(u * 48))
    }, (u, v) => base.clone().lerp(pale, .1 + .25 * Math.pow(Math.abs(u - .5) * 2, 9) + .16 * (1 - v) + .025 * Math.sin(u * 90)))
    g.add(pet)
  }
  g.rotation.x = .25; g.rotation.z = -.1
  return g
}
function orchid(color: string, pea = false) {
  const g = new T.Group()
  for (let k = 0; k < (pea ? 3 : 5); k++) {
    const p = petal(color, pea ? (k === 0 ? .32 : .24) : (k < 2 ? .36 : .29), pea ? (k === 0 ? .24 : .14) : (k < 2 ? .23 : .14), pea ? .1 : .06, pea ? .018 : .012)
    p.rotation.z = pea ? [0, 1.3, -1.3][k] : k / 5 * Math.PI * 2 + .3
    p.rotation.y = pea ? [0, .45, -.45][k] : (k % 2 ? .1 : -.1)
    g.add(p)
  }
  const lip = petal(pea ? '#a95787' : '#ddc1b3', .18, .11, .16, .02); lip.rotation.z = Math.PI; lip.position.z = .07; g.add(lip)
  ball(g, new T.Vector3(0, -.04, .1), .043, pea ? '#e3b2ca' : '#be9b4a')
  return g
}
export function stemCurve(stem: Stem) {
  const definition = BOTANICALS.find(p => p.id === stem.botanical)!
  const h = definition.length * stem.length
  const curl = definition.form === 'beargrass' ? .4 : definition.form === 'curly' ? .22 : .045
  return new T.CatmullRomCurve3(Array.from({ length: 18 }, (_, i) => {
    const t = i / 17
    return new T.Vector3(stem.bend * h * .55 * t * t + Math.sin(t * Math.PI * (definition.form === 'curly' ? 3 : 1)) * h * curl, h * t, Math.sin(t * Math.PI) * .1 * Math.sin(stem.seed * 6))
  }))
}
export function makeBotanical(stem: Stem) {
  const definition = BOTANICALS.find(p => p.id === stem.botanical)!
  const { form, color, category } = definition, group = new T.Group(), curve = stemCurve(stem)
  const woody = category === 'Branches', stemColor = woody ? '#655444' : '#536b35'
  group.add(mesh(new T.TubeGeometry(curve, 55, woody ? .025 : form === 'beargrass' ? .009 : .018, 7, false), mat(stemColor)))
  const tip = curve.getPoint(1)
  const addBloom = (bloom: T.Group, position: T.Vector3, scale = 1) => { bloom.position.copy(position); bloom.scale.setScalar(stem.size * scale); group.add(bloom) }
  if (form === 'calla') addBloom(calla(color), tip)
  else if (form === 'anthurium') addBloom(anthurium(color), tip)
  else if (form === 'tulip') { addBloom(tulip(color), tip); const l = leaf(1.55 * stem.length, .15 * stem.size, '#5c793c', false, .26); l.position.copy(curve.getPoint(.24)); l.rotation.z = .28; group.add(l) }
  else if (['rose', 'lily', 'iris', 'chrysanthemum', 'gerbera', 'dahlia'].includes(form)) {
    const bloom = radialFlower(form, color, stem.seed); bloom.rotation.y = -.15; bloom.rotation.x = -.16; addBloom(bloom, tip)
    for (let k = 0; k < (form === 'lily' || form === 'iris' ? 3 : 2); k++) { const l = leaf(.65, form === 'iris' ? .05 : .11, '#4a6636'); l.position.copy(curve.getPoint(.28 + k * .19)); l.rotation.z = (k % 2 ? -1 : 1) * .8; group.add(l) }
  } else if (form === 'orchid' || form === 'sweetpea') {
    for (let i = 0; i < 7; i++) {
      const t = .52 + i * .074, p = curve.getPoint(t), side = i % 2 ? -1 : 1
      const end = p.clone().add(new T.Vector3(side * (.18 + .05 * Math.sin(i * 3)), .15, .03))
      group.add(tube([p, p.clone().lerp(end, .5).add(new T.Vector3(0, .06, 0)), end], .007, stemColor, 10))
      if (i > 5) ball(group, end, .07 * stem.size, color, new T.Vector3(.7, 1.3, .8))
      else { const b = orchid(color, form === 'sweetpea'); b.rotation.z = side * .35; b.rotation.y = side * .2; addBloom(b, end, 1 - i * .045) }
    }
  } else if (form === 'monstera' || form === 'aspidistra') {
    const l = leaf(form === 'monstera' ? 1.3 : 1.9, form === 'monstera' ? .65 : .27, color, form === 'monstera', .35)
    l.rotation.z = -.22; l.rotation.x = -.16; addBloom(l, tip)
  } else if (form === 'palm' || form === 'fern') {
    for (let i = 0; i < 14; i++) for (const side of [-1, 1]) {
      const t = .18 + i * .056, len = (.17 + .9 * Math.sin(t * Math.PI)) * stem.size
      const l = leaf(len, form === 'fern' ? .045 : .065, color, false, .05)
      l.position.copy(curve.getPoint(t)); l.rotation.z = side * (1.2 - t * .65); l.rotation.x = .13 * side; group.add(l)
      if (form === 'fern') for (let j = 1; j < 4; j++) { const small = leaf(len * .4, .025, '#7e955b'); small.position.copy(curve.getPoint(t)); small.rotation.z = side * (1.1 + j * .18); group.add(small) }
    }
  } else if (form === 'beargrass') {
    for (let i = 0; i < 3; i++) {
      const loop = Array.from({ length: 50 }, (_, k) => { const t = k / 49, a = t * Math.PI * 1.8; return new T.Vector3((1 - Math.cos(a)) * (.45 + i * .18) * (i % 2 ? -1 : 1), Math.sin(a) * (.8 + i * .19) + t * 1.5, i * .025) })
      group.add(tube(loop, .007, color, 60))
    }
  } else if (form === 'silvergrass' || form === 'reed') {
    for (let i = 0; i < 50; i++) {
      const t = .72 + i / 50 * .28, p = curve.getPoint(t), a = i * 2.4, reach = (1 - t) * (form === 'reed' ? .6 : 1.3)
      const end = p.clone().add(new T.Vector3(Math.cos(a) * reach, .17, Math.sin(a) * reach))
      group.add(tube([p, p.clone().lerp(end, .6), end], .004, color, 8))
      ball(group, end, .022, color, new T.Vector3(.65, 2, .65))
    }
  } else if (woody || category === 'Accents') {
    const branches = form === 'curly' ? 4 : form === 'wildflower' ? 9 : 7
    for (let i = 0; i < branches; i++) {
      const t = .32 + i / branches * .6, origin = curve.getPoint(t), side = i % 2 ? -1 : 1
      const end = origin.clone().add(new T.Vector3(side * (.38 + stem.seed * .3) * (1 - t * .4), .4 + (1 - t) * .4, Math.sin(i * 4) * .16))
      group.add(tube([origin, origin.clone().lerp(end, .55).add(new T.Vector3(side * .05, -.05, 0)), end], woody ? .013 : .007, stemColor, 18))
      if (form === 'pine') {
        for (let j = 0; j < 32; j++) { const a = j * 2.4, needle = new T.Vector3(Math.cos(a) * .38, .05 + Math.sin(j * 8) * .3, Math.sin(a) * .26); group.add(tube([end, end.clone().add(needle.multiplyScalar(.55)), end.clone().add(needle.multiplyScalar(1.8))], .003, color, 7)) }
      } else if (form === 'plum') {
        for (let j = 0; j < 3; j++) { const b = orchid(color, true); b.position.copy(end.clone().lerp(origin, j * .18)); b.scale.setScalar(.55 * stem.size); b.rotation.z = i; group.add(b) }
      } else if (form === 'willow') {
        for (let j = 0; j < 3; j++) ball(group, end.clone().lerp(origin, j * .23), .055 * stem.size, color, new T.Vector3(.65, 1.45, .7))
      } else if (form === 'berries' || form === 'buds') {
        for (let j = 0; j < 4; j++) { const b = end.clone().add(new T.Vector3(Math.cos(j * 2.4) * .09, Math.sin(j * 2.4) * .09, .03)); ball(group, b, (form === 'buds' ? .05 : .065) * stem.size, color, new T.Vector3(1, form === 'buds' ? 1.6 : 1, 1)) }
      } else if (form === 'wildflower') for (let j = 0; j < 3; j++) { const b = radialFlower('small', color, j); b.position.copy(end.clone().add(new T.Vector3(j * .08, j * .09, 0))); b.scale.setScalar(.14 * stem.size); group.add(b) }
    }
  }
  group.userData.stemId = stem.id
  group.traverse(o => { o.userData.stemId = stem.id })
  return group
}

function lathe(points: number[][], material: T.Material) {
  return mesh(new T.LatheGeometry(points.map(p => new T.Vector2(p[0], p[1])), 80), material)
}
function ceramic(color: string, gloss = false) {
  const m = new T.MeshPhysicalMaterial({ color, roughness: gloss ? .19 : .69, clearcoat: gloss ? .9 : .08, clearcoatRoughness: .15, side: T.DoubleSide })
  return m
}
export function makeVessel(id: string) {
  const g = new T.Group()
  const black = ceramic('#202520', true), white = ceramic('#e0d8c6'), jade = ceramic('#7f8f7d', true)
  let body: T.Mesh
  if (id === 'kenzan') {
    body = mesh(new T.CylinderGeometry(.58, .6, .12, 64), mat('#675b3e', .5, .65)); body.position.y = .06; g.add(body)
    const pins = new T.InstancedMesh(new T.CylinderGeometry(.007, .014, .13, 5), mat('#b5a16d', .4, .6), 140)
    const transform = new T.Object3D()
    for (let i = 0; i < 140; i++) { const a = i * 2.39996, r = Math.sqrt(i / 140) * .54; transform.position.set(Math.cos(a) * r, .17, Math.sin(a) * r); transform.updateMatrix(); pins.setMatrixAt(i, transform.matrix) }
    pins.castShadow = true; g.add(pins)
  } else if (id === 'tall') {
    g.add(lathe([[.12, 0], [.24, .03], [.29, .12], [.24, 1.45], [.245, 1.55], [.21, 1.56], [.205, 1.46], [.19, .16]], white))
  } else if (id === 'object') {
    const ring = mesh(new T.TorusGeometry(.58, .2, 28, 80), white); ring.position.y = .77; g.add(ring)
    const neck = lathe([[.16, .96], [.14, 1.29], [.18, 1.34], [.13, 1.35], [.11, 1.1]], white); g.add(neck)
    const foot = mesh(new T.BoxGeometry(.85, .12, .5), white); foot.position.y = .06; g.add(foot)
  } else if (id === 'traditional') {
    g.add(lathe([[.25, 0], [.37, .06], [.34, .17], [.43, .38], [.58, .65], [.64, .96], [.65, 1.05], [.6, 1.06], [.58, .96], [.51, .68], [.28, .23]], jade))
    for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; g.add(tube([new T.Vector3(Math.cos(a) * .42, .4, Math.sin(a) * .42), new T.Vector3(Math.cos(a) * .56, .72, Math.sin(a) * .56), new T.Vector3(Math.cos(a) * .63, 1, Math.sin(a) * .63)], .003, '#abb6a0', 14)) }
  } else if (id === 'sculpture') {
    const bowl = lathe([[.14, .02], [.55, .09], [.92, .31], [1.23, .63], [1.2, .67], [.87, .36], [.5, .17], [.12, .1]], black)
    const pos = bowl.geometry.getAttribute('position')
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i); pos.setY(i, y + x * .22); pos.setZ(i, pos.getZ(i) * .55) } bowl.geometry.computeVertexNormals(); bowl.position.y = .2; g.add(bowl)
  } else if (id === 'glass') {
    const glass = new T.MeshPhysicalMaterial({ color: '#e8efea', transparent: true, opacity: .32, roughness: .06, metalness: .05, side: T.DoubleSide, depthWrite: false, clearcoat: 1 })
    g.add(lathe([[.9, .02], [1.02, .04], [1.06, .51], [1.04, .54], [1.0, .53], [.98, .1], [.88, .08]], glass))
    const water = mesh(new T.CylinderGeometry(.99, .96, .26, 64), new T.MeshPhysicalMaterial({ color: '#a9c0af', transparent: true, opacity: .2, roughness: .08, depthWrite: false })); water.position.y = .22; g.add(water)
    for (const y of [.05, .52]) { const rim = mesh(new T.TorusGeometry(1.03, .014, 8, 80), mat('#cad5ce', .18)); rim.rotation.x = Math.PI / 2; rim.position.y = y; g.add(rim) }
  } else if (id === 'ceramic') {
    g.add(lathe([[.36, .01], [.65, .05], [.85, .2], [.96, .46], [.98, .66], [.94, .69], [.89, .63], [.85, .45], [.72, .25], [.3, .12]], white))
  } else {
    g.add(lathe([[.74, 0], [1.17, .05], [1.25, .13], [1.26, .43], [1.25, .46], [1.20, .47], [1.19, .17], [.75, .1]], black))
    const water = mesh(new T.CircleGeometry(1.19, 80), new T.MeshStandardMaterial({ color: '#333e30', roughness: .11, metalness: .27 })); water.rotation.x = -Math.PI / 2; water.position.y = .32; g.add(water)
  }
  // A small dark support remains visible inside open vessels.
  if (['suiban', 'glass', 'ceramic', 'sculpture'].includes(id)) {
    const support = mesh(new T.CylinderGeometry(.31, .32, .07, 32), mat('#384031', .8)); support.position.set(-.32, .2, 0); g.add(support)
  }
  g.userData.height = VESSELS.find(v => v.id === id)?.height ?? .46
  return g
}
export function disposeGeometry(group: T.Object3D) {
  group.traverse(o => { if (o instanceof T.Mesh) o.geometry.dispose() })
}
