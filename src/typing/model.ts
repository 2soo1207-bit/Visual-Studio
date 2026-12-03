import { decompose } from './hangul.ts'

export const TYPE_WORLD = { width: 960, height: 660, floor: 620, actorHeight: 144, actorHalfWidth: 25, gravity: 200, maxFallSpeed: 190, letterLifetime: 8.5 }
const TUNING = { radiusMin: 12, radiusRange: 3, letterGap: 64, spawnTop: 110, spawnDepth: 90, speed: 1000, acceleration: 8500, reaction: .025 }
export type LetterBody = { id: number; jamo: string; x: number; y: number; vx: number; vy: number; angle: number; spin: number; radius: number; halfWidth: number; halfHeight: number; color: number; age: number; grounded: boolean; landedAt?: number }
export type TypePhase = 'ready' | 'playing' | 'over'
export class TypeFallGame {
  width = TYPE_WORLD.width
  phase: TypePhase = 'ready'
  bodies: LetterBody[] = []
  actorX = TYPE_WORLD.width / 2
  actorVelocity = 0
  actorTarget = this.actorX
  lookX = 0
  lookY = -1
  elapsed = 0
  words = 0
  hit: LetterBody | undefined
  dodges = 0
  private dodgeIntent = 0
  private reaction = 0
  private serial = 0
  private accumulator = 0
  private random: () => number
  constructor(random = Math.random) { this.random = random }
  resize(width: number) {
    const ratio = width / this.width
    this.actorX *= ratio; this.actorTarget *= ratio
    for (const body of this.bodies) body.x *= ratio
    this.width = width
  }
  reset() {
    this.phase = 'ready'; this.bodies = []; this.actorX = this.width / 2; this.actorVelocity = 0; this.actorTarget = this.actorX
    this.lookX = 0; this.lookY = -1; this.elapsed = 0; this.words = 0; this.dodges = 0; this.hit = undefined; this.reaction = 0; this.dodgeIntent = 0; this.accumulator = 0
  }
  release(word: string) {
    if (this.phase === 'over') return
    this.phase = 'playing'; this.words++
    const jamo = decompose(word)
    const usableWidth = this.width - 70
    const gap = Math.min(TUNING.letterGap, usableWidth * (this.width < 600 ? .38 : .58) / Math.max(1, jamo.length - 1))
    const span = gap * (jamo.length - 1)
    const center = 35 + span / 2 + this.random() * (usableWidth - span)
    for (let i = 0; i < jamo.length; i++) {
      const radius = TUNING.radiusMin + this.random() * TUNING.radiusRange
      this.bodies.push({ id: ++this.serial, jamo: jamo[i]!, x: Math.max(35, Math.min(this.width - 35, center + (i - (jamo.length - 1) / 2) * gap + (this.random() - .5) * 8)), y: -TUNING.spawnTop - this.random() * TUNING.spawnDepth - i * 30, vx: (this.random() - .5) * 28, vy: 10 + this.random() * 12, angle: (this.random() - .5) * 1.3, spin: (this.random() - .5) * 4.4, radius, halfWidth: radius * .68, halfHeight: radius * .82, color: Math.floor(this.random() * 5), age: 0, grounded: false })
    }
    // Keep the newest volley; never evict a body that is still in flight.
    if (this.bodies.length > 120) this.bodies = this.bodies.filter(body => !body.grounded || body.age < 2.5)
  }
  tick(seconds: number) {
    if (this.phase !== 'playing') return
    this.accumulator += Math.min(seconds, .08)
    while (this.accumulator >= 1 / 120 && this.phase === 'playing') { this.step(1 / 120); this.accumulator -= 1 / 120 }
  }
  private step(dt: number) {
    this.elapsed += dt; this.reaction -= dt
    this.bodies = this.bodies.filter(body => body.age < TYPE_WORLD.letterLifetime && (body.landedAt === undefined || this.elapsed - body.landedAt < 1.25))
    for (const b of this.bodies) {
      b.age += dt; b.vy = Math.min(TYPE_WORLD.maxFallSpeed, b.vy + TYPE_WORLD.gravity * dt); b.x += b.vx * dt; b.y += b.vy * dt; b.angle += b.spin * dt
      if (b.x < b.radius) { b.x = b.radius; b.vx = Math.abs(b.vx) * .55; b.spin *= -.6 }
      if (b.x > this.width - b.radius) { b.x = this.width - b.radius; b.vx = -Math.abs(b.vx) * .55; b.spin *= -.6 }
      if (b.y > TYPE_WORLD.floor - b.radius) {
        b.y = TYPE_WORLD.floor - b.radius
        if (b.vy > 100) b.vy *= -.24; else b.vy = 0
        b.vx *= Math.exp(-6 * dt); b.spin *= Math.exp(-5 * dt); b.grounded = true; b.landedAt ??= this.elapsed
      }
    }
    // Round proxies produce light, tumbling contacts between glyphs.
    for (let i = 0; i < this.bodies.length; i++) for (let j = i + 1; j < this.bodies.length; j++) {
      const a = this.bodies[i]!, b = this.bodies[j]!, dx = b.x - a.x, dy = b.y - a.y, distance = Math.hypot(dx, dy), limit = (a.radius + b.radius) * .73
      if (distance >= limit || distance < .01) continue
      const nx = dx / distance, ny = dy / distance, correction = (limit - distance) * .5
      a.x -= nx * correction; a.y -= ny * correction; b.x += nx * correction; b.y += ny * correction
      const speed = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
      if (speed < 0) { const impulse = -speed * .22; a.vx -= nx * impulse; a.vy -= ny * impulse; b.vx += nx * impulse; b.vy += ny * impulse; a.spin -= nx * impulse * .009; b.spin += nx * impulse * .009 }
    }
    for (const b of this.bodies) { b.vx = Math.max(-90, Math.min(90, b.vx)); b.vy = Math.min(TYPE_WORLD.maxFallSpeed, b.vy); b.spin = Math.max(-6, Math.min(6, b.spin)) }
    if (this.reaction <= 0) { this.planDodge(); this.reaction = TUNING.reaction }
    const desired = this.dodgeIntent * TUNING.speed
    this.actorVelocity += Math.max(-TUNING.acceleration * dt, Math.min(TUNING.acceleration * dt, desired - this.actorVelocity))
    this.actorX = Math.max(48, Math.min(this.width - 48, this.actorX + this.actorVelocity * dt))
    if (this.actorX === 48 || this.actorX === this.width - 48) this.actorVelocity = 0
    const target = this.bodies.filter(b => b.y < TYPE_WORLD.floor - 75).sort((a, b) => Math.abs(a.x - this.actorX) + (TYPE_WORLD.floor - a.y) * .35 - Math.abs(b.x - this.actorX) - (TYPE_WORLD.floor - b.y) * .35)[0]
    if (target) { this.lookX += (Math.max(-1, Math.min(1, (target.x - this.actorX) / 140)) - this.lookX) * dt * 7; this.lookY = Math.min(-.25, (target.y - TYPE_WORLD.floor + 80) / 400) }
    else this.lookX *= Math.exp(-dt * 4)
    for (const b of this.bodies) if (!b.grounded && letterHitsActor(b, this.actorX)) {
      this.hit = b; this.phase = 'over'; this.actorVelocity = 0; return
    }
  }
  private planDodge() {
    const threats = this.bodies.filter(b => !b.grounded)
    if (!threats.length) { this.actorTarget = this.actorX; this.dodgeIntent = 0; return }
    const interval = .06, steps = 50
    const forecast = Array.from({ length: steps }, (_, index) => {
      const time = (index + 1) * interval
      return threats.flatMap(body => {
        const velocity = Math.min(body.vy, TYPE_WORLD.maxFallSpeed)
        const accelerating = Math.min(time, Math.max(0, (TYPE_WORLD.maxFallSpeed - velocity) / TYPE_WORLD.gravity))
        const y = body.y + velocity * accelerating + .5 * TYPE_WORLD.gravity * accelerating * accelerating + TYPE_WORLD.maxFallSpeed * (time - accelerating)
        const angle = body.angle + body.spin * time
        const extentX = Math.abs(Math.cos(angle)) * body.halfWidth + Math.abs(Math.sin(angle)) * body.halfHeight
        const extentY = Math.abs(Math.sin(angle)) * body.halfWidth + Math.abs(Math.cos(angle)) * body.halfHeight
        if (y < TYPE_WORLD.floor - 142 - extentY || y > TYPE_WORLD.floor - 25 + extentY) return []
        const span = this.width - body.radius * 2
        const wrapped = ((body.x - body.radius + body.vx * time) % (span * 2) + span * 2) % (span * 2)
        return [{ x: body.radius + (wrapped <= span ? wrapped : span * 2 - wrapped), radius: TYPE_WORLD.actorHalfWidth + extentX + 5 }]
      })
    })
    type Path = { x: number; velocity: number; cost: number; first: number }
    let paths: Path[] = [{ x: this.actorX, velocity: this.actorVelocity, cost: 0, first: 0 }]
    const bucketSize = Math.max(12, (this.width - 96) / 28)
    for (let step = 0; step < steps; step++) {
      const buckets = new Map<number, Path[]>()
      for (const path of paths) for (const action of [-1, 0, 1]) {
        const desired = action * TUNING.speed
        let velocity = path.velocity + Math.max(-TUNING.acceleration * interval, Math.min(TUNING.acceleration * interval, desired - path.velocity))
        const x = Math.max(48, Math.min(this.width - 48, path.x + (path.velocity + velocity) * .5 * interval))
        if (x === 48 || x === this.width - 48) velocity = 0
        let cost = path.cost + Math.abs(x - path.x) * .0003 + Math.abs(velocity - path.velocity) * .00001
        for (const threat of forecast[step]!) {
          const distance = threat.x >= Math.min(x, path.x) && threat.x <= Math.max(x, path.x) ? 0 : Math.min(Math.abs(threat.x - x), Math.abs(threat.x - path.x))
          if (distance < threat.radius) cost += 5000 + (steps - step) * 150
          else if (distance < threat.radius + 45) cost += Math.pow(1 - (distance - threat.radius) / 45, 2) * .8
        }
        const candidate = { x, velocity, cost, first: step === 0 ? action : path.first }
        const key = Math.round((x - 48) / bucketSize), bucket = buckets.get(key) ?? []
        const sameVelocity = bucket.findIndex(p => Math.sign(p.velocity) === Math.sign(velocity))
        if (sameVelocity >= 0) { if (cost < bucket[sameVelocity]!.cost) bucket[sameVelocity] = candidate }
        else bucket.push(candidate)
        bucket.sort((a, b) => a.cost - b.cost); if (bucket.length > 2) bucket.pop()
        buckets.set(key, bucket)
      }
      paths = [...buckets.values()].flat()
    }
    const best = paths.sort((a, b) => a.cost - b.cost)[0]!
    const target = best.first < 0 ? 48 : best.first > 0 ? this.width - 48 : this.actorX
    if (Math.abs(target - this.actorTarget) > 32) this.dodges++
    this.actorTarget = target; this.dodgeIntent = best.first
  }
}
/** SAT between a rotated glyph bounds and the character's head/body bounds. */
export function letterHitsActor(body: LetterBody, actorX: number) {
  const boxes = [
    { x: actorX, y: TYPE_WORLD.floor - 116, hw: 23, hh: 26 },
    { x: actorX, y: TYPE_WORLD.floor - 58, hw: TYPE_WORLD.actorHalfWidth, hh: 33 },
  ]
  const c = Math.cos(body.angle), s = Math.sin(body.angle)
  return boxes.some(box => {
    const dx = body.x - box.x, dy = body.y - box.y
    return Math.abs(dx) <= box.hw + Math.abs(c) * body.halfWidth + Math.abs(s) * body.halfHeight &&
      Math.abs(dy) <= box.hh + Math.abs(s) * body.halfWidth + Math.abs(c) * body.halfHeight &&
      Math.abs(dx * c + dy * s) <= body.halfWidth + box.hw * Math.abs(c) + box.hh * Math.abs(s) &&
      Math.abs(-dx * s + dy * c) <= body.halfHeight + box.hw * Math.abs(s) + box.hh * Math.abs(c)
  })
}
