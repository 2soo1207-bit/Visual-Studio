import { CatmullRomCurve3, Color, Float32BufferAttribute, LatheGeometry, TubeGeometry, Vector2, Vector3, type BufferGeometry, type Curve } from 'three'
import type { CreamKnot } from './soft-serve-model.ts'
import { ICE_FLAVORS, type IceFlavor } from './ice-flavors.ts'

export const CREAM_CAMERA_TILT = 0.2
export const CREAM_CAMERA_COS = Math.cos(CREAM_CAMERA_TILT)
const SECTION_SEGMENTS = 36

/** A six-lobed piping tip, swept along an actual three-dimensional curve. */
export function flutedTube(path: Curve<Vector3>, segments: number, radius: number, tailStart = 1, tipScale = 1) {
  const geometry = new TubeGeometry(path, segments, radius, SECTION_SEGMENTS, false)
  const positions = geometry.getAttribute('position')
  const center = new Vector3(), radial = new Vector3()
  for (let i = 0; i <= segments; i++) {
    const u = i / segments
    path.getPointAt(u, center)
    const tail = tailStart >= 1 ? 0 : Math.max(0, (u - tailStart) / (1 - tailStart))
    const taper = 1 - (1 - tipScale) * tail * tail * (3 - 2 * tail)
    for (let j = 0; j <= SECTION_SEGMENTS; j++) {
      const index = i * (SECTION_SEGMENTS + 1) + j
      radial.fromBufferAttribute(positions, index).sub(center)
      const angle = j / SECTION_SEGMENTS * Math.PI * 2
      const piping = 1 + 0.095 * Math.cos(angle * 6 + u * 1.8)
      radial.multiplyScalar(piping * taper).add(center)
      positions.setXYZ(index, radial.x, radial.y, radial.z)
    }
  }
  geometry.computeVertexNormals()
  // Duplicate UV seam vertices must share a normal to keep the cream smooth.
  const normals = geometry.getAttribute('normal')
  const normal = new Vector3()
  for (let i = 0; i <= segments; i++) {
    const first = i * (SECTION_SEGMENTS + 1), last = first + SECTION_SEGMENTS
    normal.fromBufferAttribute(normals, first).add(new Vector3().fromBufferAttribute(normals, last)).normalize()
    normals.setXYZ(first, normal.x, normal.y, normal.z)
    normals.setXYZ(last, normal.x, normal.y, normal.z)
  }
  geometry.computeBoundingSphere()
  return geometry
}

export function buildServeGeometry(knots: CreamKnot[], height: number, pouring: boolean) {
  const bins = Math.max(2, Math.ceil(height / 8) + 1)
  const centers = new Float32Array(bins), weights = new Float32Array(bins)
  const flavors: (IceFlavor | undefined)[] = Array(bins)
  for (const knot of knots) {
    const index = Math.min(bins - 1, Math.floor(knot.height / 8))
    centers[index]! += Math.max(-72, Math.min(72, knot.x)) * 0.75
    weights[index]!++
    flavors[index] = knot.flavor ?? 'vanilla'
  }
  for (let i = 0; i < bins; i++) {
    centers[i] = weights[i] ? centers[i]! / weights[i]! : (centers[i - 1] ?? 0)
    flavors[i] ??= flavors[i - 1] ?? knots[0]?.flavor ?? 'vanilla'
  }
  const colors = flavors.map((flavor) => new Color(ICE_FLAVORS[flavor!].color))
  const centerAt = (h: number) => {
    const index = h / 8
    const low = Math.min(bins - 1, Math.floor(index)), high = Math.min(bins - 1, low + 1)
    return centers[low]! * (1 - (index - low)) + centers[high]! * (index - low)
  }
  const radiusAt = (h: number) => 37 - 25 * Math.pow(h / (height + 24), 1.15)
  const points: Vector3[] = []
  const count = Math.max(8, Math.ceil(height / 1.1))
  for (let i = 0; i <= count; i++) {
    const h = height * i / count
    const angle = -Math.PI / 2 + h / 26 * Math.PI * 2
    const radius = radiusAt(h)
    points.push(new Vector3(centerAt(h) + Math.cos(angle) * radius, h / CREAM_CAMERA_COS, Math.sin(angle) * radius * 0.78))
  }
  // The last turn curls back into the falling stream, then tapers to a soft tip on release.
  const end = points[points.length - 1]!.clone()
  const tangent = end.clone().sub(points[points.length - 2]!).normalize()
  const tipX = Math.max(-72, Math.min(72, knots[knots.length - 1]?.x ?? 0))
  const tip = new Vector3(tipX * 0.7, (height + 19) / CREAM_CAMERA_COS, 0)
  const firstControl = end.clone().addScaledVector(tangent, 12)
  const secondControl = tip.clone().add(new Vector3(0, -9, 0))
  for (let i = 1; i <= 10; i++) {
    const t = i / 10, v = 1 - t
    points.push(end.clone().multiplyScalar(v ** 3).addScaledVector(firstControl, 3 * v * v * t).addScaledVector(secondControl, 3 * v * t * t).addScaledVector(tip, t ** 3))
  }
  const curve = new CatmullRomCurve3(points, false, 'centripetal')
  const tailStart = Math.max(0.45, 1 - end.distanceTo(tip) * 1.4 / Math.max(1, curve.getLength()))
  const coil = flutedTube(curve, Math.max(72, Math.min(680, Math.ceil(curve.getLength() / 2.3))), 14.2, tailStart, pouring ? 0.82 : 0.12)

  // Soft serve fills the middle as it compresses; a cream core avoids hollow rings.
  const coreHeight = Math.max(0.5, height - 8)
  const profile: Vector2[] = [new Vector2(0, 0)]
  const levels = Math.max(3, Math.ceil(coreHeight / 5))
  for (let i = 0; i <= levels; i++) {
    const h = coreHeight * i / levels
    profile.push(new Vector2(radiusAt(h) * 0.94, h / CREAM_CAMERA_COS))
  }
  profile.push(new Vector2(0, coreHeight / CREAM_CAMERA_COS))
  const core = new LatheGeometry(profile, 40)
  const positions = core.getAttribute('position')
  for (let i = 0; i < positions.count; i++) positions.setX(i, positions.getX(i) + centerAt(positions.getY(i) * CREAM_CAMERA_COS))
  core.computeVertexNormals()
  core.computeBoundingSphere()
  function colorLayers(geometry: BufferGeometry) {
    const positions = geometry.getAttribute('position')
    const data = new Float32Array(positions.count * 3)
    const color = new Color()
    for (let i = 0; i < positions.count; i++) {
      const level = Math.max(0, Math.min(bins - 1, positions.getY(i) * CREAM_CAMERA_COS / 8))
      const low = Math.floor(level), high = Math.min(bins - 1, low + 1)
      color.copy(colors[low]!).lerp(colors[high]!, level - low)
      data[i * 3] = color.r; data[i * 3 + 1] = color.g; data[i * 3 + 2] = color.b
    }
    geometry.setAttribute('color', new Float32BufferAttribute(data, 3))
  }
  colorLayers(coil)
  colorLayers(core)
  return { coil, core }
}
