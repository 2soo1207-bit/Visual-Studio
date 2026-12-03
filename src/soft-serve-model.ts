export const ICE_WORLD = { width: 500, height: 700, nozzleX: 250, nozzleY: 108, rimY: 535, mouth: 51, target: 350 }
export const ICE_DIFFICULTY = {
  label: '매우 어려움',
  emissionRate: 38,
  fallSpeed: 650,
  gravity: 280,
  leanResponse: 0.032,
  leanRecovery: 3.7,
  centerTolerance: 32,
  slendernessLimit: 3,
  slendernessWeight: 0.25,
  leanWeight: 0.04,
  collapseThreshold: 0.88,
  collapseDelay: 0.22,
}
export type IcePhase = 'ready' | 'playing' | 'won' | 'fallen'
export type CreamKnot = { x: number; height: number; flavor: IceFlavor }
export type CreamDrop = { y: number; velocity: number; flavor: IceFlavor }

/** Every drop has only a vertical coordinate: the nozzle can never move sideways. */
export class SoftServeGame {
  coneX = ICE_WORLD.nozzleX
  targetX = ICE_WORLD.nozzleX
  coneY = ICE_WORLD.rimY
  targetY = ICE_WORLD.rimY
  flavor: IceFlavor = 'vanilla'
  pouring = false
  phase: IcePhase = 'ready'
  knots: CreamKnot[] = []
  drops: CreamDrop[] = []
  height = 0
  risk = 0
  lean = 0
  missed = 0
  fallTime = 0
  fallDirection = 1
  fallOriginX = ICE_WORLD.nozzleX
  fallOriginY = ICE_WORLD.rimY
  fallReason: 'balance' | 'overhang' = 'balance'
  massOffset = 0
  missedFlavor: IceFlavor = 'vanilla'
  private bounds = { left: 57, right: ICE_WORLD.width - 57, top: 300, bottom: ICE_WORLD.height - 150 }
  private profile = new Float32Array(61)
  private emission = 0
  private unstableTime = 0

  reset() {
    this.coneX = ICE_WORLD.nozzleX
    this.targetX = ICE_WORLD.nozzleX
    this.coneY = this.targetY = ICE_WORLD.rimY
    this.pouring = false
    this.phase = 'ready'
    this.knots = []
    this.drops = []
    this.profile.fill(0)
    this.height = 0
    this.risk = 0
    this.lean = 0
    this.missed = 0
    this.fallTime = 0
    this.fallDirection = 1
    this.fallOriginX = ICE_WORLD.nozzleX
    this.fallOriginY = ICE_WORLD.rimY
    this.fallReason = 'balance'
    this.massOffset = 0
    this.missedFlavor = this.flavor
    this.emission = 0
    this.unstableTime = 0
  }

  begin() {
    if (this.phase === 'won' || this.phase === 'fallen') return
    this.phase = 'playing'
    this.pouring = true
  }

  release() { this.pouring = false; this.emission = 0 }

  setBounds(left: number, right: number) {
    this.bounds.left = left
    this.bounds.right = right
    this.move(this.targetX, this.targetY)
  }

  move(x: number, y = this.targetY) {
    if (this.phase === 'won' || this.phase === 'fallen') return
    this.targetX = Math.max(this.bounds.left, Math.min(this.bounds.right, x))
    this.targetY = Math.max(this.minimumY(), Math.min(this.bounds.bottom, y))
  }

  private minimumY() { return Math.max(this.bounds.top, ICE_WORLD.nozzleY + this.height + 48) }

  private collapse(reason: 'balance' | 'overhang') {
    this.phase = 'fallen'
    this.fallReason = reason
    this.fallDirection = Math.sign(this.massOffset + this.lean * 0.7) || 1
    this.fallOriginX = this.coneX
    this.fallOriginY = this.coneY
    this.targetX = this.coneX
    this.targetY = this.coneY
    this.release()
    this.drops = []
  }

  private surface(x: number): number | null {
    if (Math.abs(x) > 82) return null
    let surface: number | null = Math.abs(x) < ICE_WORLD.mouth ? 0 : null
    for (let i = 0; i < this.profile.length; i++) {
      const distance = Math.abs((i - 30) * 3 - x)
      if (distance <= 11 && this.profile[i]! > 0) {
        surface = Math.max(surface ?? 0, this.profile[i]! - distance * 0.26)
      }
    }
    return surface
  }

  private deposit(x: number, support: number, flavor: IceFlavor) {
    const height = support + 1.85
    this.knots.push({ x, height, flavor })
    this.height = Math.max(this.height, height)
    for (let i = 0; i < this.profile.length; i++) {
      const distance = Math.abs((i - 30) * 3 - x)
      if (distance <= 12) this.profile[i] = Math.max(this.profile[i]!, height - 4 * (distance / 12) ** 2)
    }
    return this.height >= ICE_WORLD.target
  }

  tick(seconds: number) {
    // Small fixed steps keep fast drag input and thin streams from tunnelling through the stack.
    let remaining = Math.max(0, Math.min(seconds, 0.08))
    while (remaining > 0.000001) {
      const dt = Math.min(1 / 120, remaining)
      remaining -= dt
      this.step(dt)
    }
  }

  private step(dt: number) {
    if (this.phase === 'fallen') { this.fallTime = Math.min(1.2, this.fallTime + dt); return }
    if (this.phase === 'won') return
    const previousX = this.coneX
    const previousY = this.coneY
    this.coneX += (this.targetX - this.coneX) * (1 - Math.exp(-dt * 20))
    this.targetY = Math.max(this.minimumY(), this.targetY)
    this.coneY += (this.targetY - this.coneY) * (1 - Math.exp(-dt * 20))
    const speed = (this.coneX - previousX) / dt
    this.lean += (-speed * ICE_DIFFICULTY.leanResponse + this.massOffset * 0.22 - this.lean) * (1 - Math.exp(-dt * ICE_DIFFICULTY.leanRecovery))

    if (this.pouring) {
      this.emission += dt
      while (this.emission >= 1 / ICE_DIFFICULTY.emissionRate) {
        this.emission -= 1 / ICE_DIFFICULTY.emissionRate
        this.drops.push({ y: ICE_WORLD.nozzleY, velocity: ICE_DIFFICULTY.fallSpeed, flavor: this.flavor })
      }
    }
    const alive: CreamDrop[] = []
    let completed = false
    for (const drop of this.drops) {
      const previousDropY = drop.y
      drop.velocity += ICE_DIFFICULTY.gravity * dt
      drop.y += drop.velocity * dt
      const localX = ICE_WORLD.nozzleX - this.coneX - this.lean * 0.55
      const support = this.surface(localX)
      const surfaceY = support === null ? Infinity : this.coneY - support
      if (support !== null && previousDropY - 10 <= previousY - support && drop.y + 10 >= surfaceY) {
        if (this.deposit(localX, support, drop.flavor)) { completed = true; break }
      } else if (drop.y > ICE_WORLD.height - 10) { this.missed++; this.missedFlavor = drop.flavor }
      else alive.push(drop)
    }
    this.drops = completed ? [] : alive

    if (this.knots.length) {
      let left = Infinity, right = -Infinity, moment = 0, mass = 0, topMoment = 0, topMass = 0
      for (const knot of this.knots) {
        const weight = 1 + knot.height / Math.max(1, this.height) * 2
        moment += knot.x * weight
        mass += weight
        if (knot.height > this.height - 35) { topMoment += knot.x; topMass++ }
        if (knot.height < 55) { left = Math.min(left, knot.x - 12); right = Math.max(right, knot.x + 12) }
      }
      this.massOffset = moment / mass
      const baseWidth = Math.max(24, right - left)
      const center = this.massOffset + this.lean * 0.65
      const overhang = (topMass ? topMoment / topMass : this.massOffset) + this.lean
      const supportLimit = ICE_WORLD.mouth * 0.65 - this.height * 0.025
      const heightSensitivity = 1 + this.height / ICE_WORLD.target * 0.75
      this.risk = Math.max(0, (Math.abs(center) / ICE_DIFFICULTY.centerTolerance + Math.max(0, this.height / baseWidth - ICE_DIFFICULTY.slendernessLimit) * ICE_DIFFICULTY.slendernessWeight + Math.abs(this.lean) * ICE_DIFFICULTY.leanWeight) * heightSensitivity)
      if (this.height > 35 && (Math.abs(center) > supportLimit || Math.abs(overhang) > ICE_WORLD.mouth + 8)) { this.collapse('overhang'); return }
      if (this.risk > ICE_DIFFICULTY.collapseThreshold && this.height > 50) this.unstableTime += dt
      else this.unstableTime = Math.max(0, this.unstableTime - dt * 1.1)
      if (this.unstableTime > ICE_DIFFICULTY.collapseDelay) { this.collapse('balance'); return }
    }
    if (completed) { this.phase = 'won'; this.release(); this.drops = [] }
  }
}
import type { IceFlavor } from './ice-flavors.ts'

