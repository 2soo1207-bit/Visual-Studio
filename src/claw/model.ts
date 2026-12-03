import RAPIER from '@dimforge/rapier3d-compat'
import { plushHull, SPECIES } from './plush.ts'

export const FLOOR_Y = 2.05
export const TOY_COUNT = 60
export const HOME = { x: 0, y: 5.5, z: -.25 }
export const EXIT = { x: 0, y: 5.5, z: 1.55 }
export type Phase = 'ready' | 'lowering' | 'closing' | 'lifting' | 'travel' | 'opening' | 'delivery' | 'returning'
export const PHASE_LABEL: Record<Phase, string> = { ready: '위치를 맞춰 주세요', lowering: '집게 내려가는 중', closing: '인형 잡는 중', lifting: '집게 올라가는 중', travel: '출구로 이동 중', opening: '집게 펼치는 중', delivery: '인형 배출 중', returning: '다음 뽑기 준비 중' }
export type Toy = { id: number; species: number; body: RAPIER.RigidBody; won: boolean; deliveredAt: number; removed: boolean }
export type Prize = { species: number; date: number; id: string }
export type Vector = { x: number; y: number; z: number }
export function seededRandom(seed = 8271) { return () => { seed = Math.imul(1664525, seed) + 1013904223 | 0; return (seed >>> 0) / 4294967296 } }
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const approach = (v: number, target: number, distance: number) => v + clamp(target - v, -distance, distance)
let init: Promise<void> | undefined
export function initPhysics() { return init ??= RAPIER.init() }

export class ClawGame {
  world: RAPIER.World
  toys: Toy[] = []
  phase: Phase = 'ready'
  claw = { ...HOME }
  openness = 1
  elapsed = 0
  phaseTime = 0
  attempts = 0
  held: Toy | null = null
  target: Toy | null = null
  stable = false
  targetY = FLOOR_Y + .7
  onPrize?: (prize: Prize) => void
  onMiss?: () => void
  private rng: () => number
  private holdOffset: Vector = { x: 0, y: 0, z: 0 }
  private accumulator = 0
  private liftStart = 0
  private released: Toy | null = null
  private cycleWon = false
  constructor(random = Math.random, count = TOY_COUNT) {
    this.rng = random
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
    this.world.timestep = 1 / 60
    this.world.integrationParameters.numSolverIterations = 8
    // The front-center floor opening is real, with a sloped chute underneath.
    this.box({ x: 0, y: FLOOR_Y - .10, z: -.48 }, { x: 2.65, y: .1, z: 1.57 })
    for (const s of [-1, 1]) {
      this.box({ x: s * 1.73, y: FLOOR_Y - .1, z: 1.57 }, { x: .92, y: .1, z: .48 })
      this.box({ x: s * 2.7, y: 3.9, z: 0 }, { x: .075, y: 1.85, z: 2.05 })
      this.box({ x: s * .87, y: 1.2, z: 1.8 }, { x: .065, y: .9, z: .9 })
    }
    this.box({ x: 0, y: 3.9, z: -2.08 }, { x: 2.7, y: 1.85, z: .06 })
    this.box({ x: 0, y: 3.9, z: 2.08 }, { x: 2.7, y: 1.85, z: .06 })
    this.box({ x: 0, y: 1.2, z: .98 }, { x: .86, y: .85, z: .06 })
    this.box({ x: 0, y: .81, z: 1.85 }, { x: .81, y: .07, z: 1.04 }, .52)
    this.box({ x: 0, y: .22, z: 2.5 }, { x: 1.06, y: .07, z: .75 })
    this.box({ x: 0, y: .42, z: 3.2 }, { x: 1.06, y: .2, z: .06 })
    this.box({ x: 0, y: -.14, z: 0 }, { x: 20, y: .1, z: 20 })
    this.box({ x: 0, y: FLOOR_Y + .29, z: 1.10 }, { x: .85, y: .29, z: .045 })
    for (const side of [-1, 1]) this.box({ x: side * .85, y: FLOOR_Y + .29, z: 1.58 }, { x: .045, y: .29, z: .48 })
    const cells = Array.from({ length: 30 }, (_, i) => ({ x: (i % 6 - 2.5) * .78, z: (Math.floor(i / 6) - 2) * .68 })).filter(p => !(p.z > .9 && Math.abs(p.x) < .9))
    const hulls = SPECIES.map((_, i) => plushHull(i))
    for (let i = 0; i < count; i++) {
      const species = i % SPECIES.length
      const cell = cells[i % cells.length]!, level = Math.floor(i / cells.length)
      const x = cell.x + (random() - .5) * .10
      const z = cell.z + (random() - .5) * .10
      const rotation = this.quaternion((random() - .5) * 2.4, random() * Math.PI * 2, (random() - .5) * 2.5)
      const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, 3.25 + level * 1.25 + random() * .2, z)
        .setRotation(rotation).setLinearDamping(.7).setAngularDamping(1.7).setCcdEnabled(true))
      const collider = RAPIER.ColliderDesc.convexHull(hulls[species]!)!
      collider.setDensity(2).setFriction(.85).setRestitution(.025)
      this.world.createCollider(collider, body)
      this.toys.push({ id: i, species, body, won: false, deliveredAt: -1, removed: false })
    }
  }
  private quaternion(x: number, y: number, z: number) {
    const a = Math.cos(x / 2), b = Math.sin(x / 2), c = Math.cos(y / 2), d = Math.sin(y / 2), e = Math.cos(z / 2), f = Math.sin(z / 2)
    return { x: b * c * e + a * d * f, y: a * d * e - b * c * f, z: a * c * f + b * d * e, w: a * c * e - b * d * f }
  }
  private box(p: Vector, half: Vector, pitch = 0) {
    const collider = RAPIER.ColliderDesc.cuboid(half.x, half.y, half.z).setTranslation(p.x, p.y, p.z).setFriction(.5)
    if (pitch) collider.setRotation(this.quaternion(pitch, 0, 0))
    this.world.createCollider(collider)
  }
  settle(steps = 300) {
    for (let i = 0; i < steps; i++) {
      this.world.step()
      // Loading only: put any toy that bounced into the empty chute back in the bay,
      // then let gravity settle it again. Gameplay never teleports fallen prizes.
      for (const toy of this.toys) {
        const p = toy.body.translation()
        if (p.y < FLOOR_Y && p.z > .9) {
          toy.body.setTranslation({ x: (this.rng() - .5) * 3, y: 4.2, z: -1.2 }, true)
          toy.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
          toy.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
        }
      }
    }
  }
  move(x: number, z: number, dt: number) {
    if (this.phase !== 'ready') return
    const norm = Math.max(1, Math.hypot(x, z))
    this.claw.x = clamp(this.claw.x + x / norm * dt * 1.8, -2.0, 2.0)
    this.claw.z = clamp(this.claw.z + z / norm * dt * 1.8, -1.5, .85)
  }
  start() {
    if (this.phase !== 'ready') return false
    this.attempts++; this.cycleWon = false; this.released = null
    this.target = this.toys.filter(toy => !toy.won && toy.body.translation().y > FLOOR_Y &&
      Math.hypot(toy.body.translation().x - this.claw.x, toy.body.translation().z - this.claw.z) < .52)
      .sort((a, b) => b.body.translation().y - a.body.translation().y)[0] ?? null
    this.targetY = this.target ? this.target.body.translation().y + .66 : FLOOR_Y + .82
    this.setPhase('lowering')
    return true
  }
  private setPhase(phase: Phase) { this.phase = phase; this.phaseTime = 0 }
  private grab() {
    const toy = this.target
    if (!toy || toy.won) return
    const p = toy.body.translation(), distance = Math.hypot(p.x - this.claw.x, p.z - this.claw.z)
    if (distance > .52 || Math.abs(p.y + .66 - this.claw.y) > .45) return
    this.held = toy
    this.stable = this.rng() < clamp(.92 - distance * 1.3, .2, .92)
    this.holdOffset = { x: p.x - this.claw.x, y: p.y - this.claw.y, z: p.z - this.claw.z }
    toy.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true)
    toy.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    toy.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
  }
  private release(intoChute: boolean) {
    if (!this.held) return
    const toy = this.held
    toy.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true)
    toy.body.setLinvel({ x: 0, y: -.25, z: intoChute ? .08 : 0 }, true)
    toy.body.setAngvel({ x: intoChute ? .2 : .8, y: .2, z: intoChute ? 0 : .5 }, true)
    this.released = intoChute ? toy : null
    this.held = null
  }
  update(delta: number) {
    this.accumulator += Math.min(delta, .1)
    while (this.accumulator >= 1 / 60) { this.step(1 / 60); this.accumulator -= 1 / 60 }
  }
  private step(dt: number) {
    this.elapsed += dt; this.phaseTime += dt
    if (this.phase === 'lowering') {
      this.claw.y = approach(this.claw.y, this.targetY, dt * 1.5)
      if (this.claw.y === this.targetY) this.setPhase('closing')
    } else if (this.phase === 'closing') {
      this.openness = Math.max(0, 1 - this.phaseTime / .9)
      if (this.phaseTime >= .9) { this.grab(); this.liftStart = this.claw.y; this.setPhase('lifting') }
    } else if (this.phase === 'lifting') {
      this.claw.y = approach(this.claw.y, HOME.y, dt * 1.25)
      if (this.held && this.stable) {
        this.holdOffset.x = approach(this.holdOffset.x, 0, dt * .5)
        this.holdOffset.z = approach(this.holdOffset.z, 0, dt * .5)
      }
      if (this.held && !this.stable && this.claw.y - this.liftStart > .65) this.release(false)
      if (this.claw.y === HOME.y) this.setPhase('travel')
    } else if (this.phase === 'travel') {
      this.claw.x = approach(this.claw.x, EXIT.x, dt * 1.5); this.claw.z = approach(this.claw.z, EXIT.z, dt * 1.5)
      if (this.claw.x === EXIT.x && this.claw.z === EXIT.z) this.setPhase('opening')
    } else if (this.phase === 'opening') {
      this.openness = Math.min(1, this.phaseTime / .8)
      if (this.openness > .55 && this.held) this.release(true)
      if (this.phaseTime >= .8) this.setPhase('delivery')
    } else if (this.phase === 'delivery') {
      if ((!this.released && this.phaseTime > .4) || this.cycleWon || this.phaseTime > 5) this.setPhase('returning')
    } else if (this.phase === 'returning') {
      this.claw.x = approach(this.claw.x, HOME.x, dt * 1.6); this.claw.z = approach(this.claw.z, HOME.z, dt * 1.6)
      if (this.claw.x === HOME.x && this.claw.z === HOME.z) { if (!this.cycleWon) this.onMiss?.(); this.setPhase('ready') }
    }
    if (this.held) {
      this.held.body.setNextKinematicTranslation({ x: this.claw.x + this.holdOffset.x, y: this.claw.y + this.holdOffset.y, z: this.claw.z + this.holdOffset.z })
    }
    this.world.step()
    for (const toy of this.toys) {
      if (toy.removed) continue
      if (toy.won && this.elapsed - toy.deliveredAt > 1.2) {
        this.world.removeRigidBody(toy.body); toy.removed = true; continue
      }
      const p = toy.body.translation()
      if (!toy.won && toy === this.released && p.y < 1.25 && p.z > 2.18) {
        toy.won = true; toy.deliveredAt = this.elapsed
        this.cycleWon = true
        this.onPrize?.({ species: toy.species, date: Date.now(), id: `${Date.now()}-${toy.id}` })
      }
    }
  }
  dispose() { this.world.free() }
}
