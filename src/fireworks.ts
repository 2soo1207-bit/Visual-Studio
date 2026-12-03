export interface Point { x: number; y: number }
export interface Spark extends Point {
  vx: number
  vy: number
  hue: number
  life: number
  duration: number
  size: number
  twinkle: boolean
  tail: Point[]
}

/** Sample by distance while preserving travel order along the original path. */
export function samplePath(path: Point[], spacing = 48, maxPoints = 32): Point[] {
  if (!path.length) return []
  if (path.length === 1 || maxPoints <= 1) return [path[path.length - 1]!]
  let length = 0
  for (let i = 1; i < path.length; i++) length += Math.hypot(path[i]!.x - path[i - 1]!.x, path[i]!.y - path[i - 1]!.y)
  if (length < 18) return [path[path.length - 1]!]
  const step = Math.max(spacing, length / (maxPoints - 1))
  const result: Point[] = [path[0]!]
  let traveled = 0
  let next = step
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!, b = path[i]!
    const segment = Math.hypot(b.x - a.x, b.y - a.y)
    if (segment === 0) continue
    while (next <= traveled + segment && result.length < maxPoints - 1) {
      const t = (next - traveled) / segment
      result.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
      next += step
    }
    traveled += segment
  }
  const end = path[path.length - 1]!
  const last = result[result.length - 1]!
  if (Math.hypot(last.x - end.x, last.y - end.y) > 0.001 || result.length === 1) result.push(end)
  return result
}

/** Sphere, ring, heart, five-point star, and willow share particle physics. */
export function burstParticles(point: Point, charge: number, reducedMotion = false): Spark[] {
  charge = Math.max(0, Math.min(charge, 1))
  const shape = Math.floor(Math.random() * 5)
  const hue = Math.random() * 360
  const colorMode = Math.random()
  const count = reducedMotion ? 30 + Math.round(charge * 20) : 85 + Math.round(charge * 105)
  const speed = (90 + charge * 210) * (reducedMotion ? 0.5 : 1)
  const rotation = Math.random() * Math.PI * 2
  return Array.from({ length: count }, (_, i) => {
    const angle = i / count * Math.PI * 2
    let vx = Math.cos(angle), vy = Math.sin(angle)
    let spread = Math.sqrt(Math.random())
    if (shape === 1) spread = 0.9 + Math.random() * 0.1
    if (shape === 2) {
      vx = 16 * Math.sin(angle) ** 3 / 18
      vy = -(13 * Math.cos(angle) - 5 * Math.cos(2 * angle) - 2 * Math.cos(3 * angle) - Math.cos(4 * angle)) / 18
      spread = 0.88 + Math.random() * 0.12
    }
    if (shape === 3) {
      const tip = angle / (Math.PI * 2) * 10
      const index = Math.floor(tip), fraction = tip - index
      const a = index * Math.PI / 5 - Math.PI / 2, b = (index + 1) * Math.PI / 5 - Math.PI / 2
      const ra = index % 2 === 0 ? 1 : 0.43, rb = index % 2 === 0 ? 0.43 : 1
      vx = Math.cos(a) * ra * (1 - fraction) + Math.cos(b) * rb * fraction
      vy = Math.sin(a) * ra * (1 - fraction) + Math.sin(b) * rb * fraction
      spread = 0.9 + Math.random() * 0.1
    }
    if (shape === 4) { vy *= 0.7; spread = 0.55 + Math.random() * 0.45 }
    const turn = shape === 2 ? 0 : rotation
    const rotatedX = vx * Math.cos(turn) - vy * Math.sin(turn)
    const rotatedY = vx * Math.sin(turn) + vy * Math.cos(turn)
    const duration = (1.5 + Math.random() * 0.9 + charge * 0.7) * (reducedMotion ? 0.65 : 1)
    return {
      ...point, vx: rotatedX * speed * spread, vy: rotatedY * speed * spread,
      hue: colorMode < 0.2 ? hue + i / count * 130 : hue + (Math.random() - 0.5) * 35,
      life: duration, duration, size: 0.8 + Math.random() * 1.1 + charge * 0.45,
      twinkle: shape === 4 || Math.random() < 0.2, tail: [],
    }
  })
}
