import assert from 'node:assert/strict'
import { initPhysics, ClawGame, FLOOR_Y, TOY_COUNT, seededRandom } from '../src/claw/model.ts'
import { plushHull, plushParts, SPECIES } from '../src/claw/plush.ts'
import { fingerPoints } from '../src/claw/renderer.ts'
import { Vector3, Quaternion } from 'three'
await initPhysics()

// Every rendered species' envelope is finite and includes extremities in the collision geometry.
assert.equal(SPECIES.length, 12)
for (let i = 0; i < 12; i++) assert([...plushHull(i)].every(Number.isFinite))
// Each ear, facial feature, and limb must intersect the connected stuffed body.
function inside(part, point) {
  const angle = -(part.tilt ?? 0), x = point.x - part.p[0], y = point.y - part.p[1]
  const lx = x * Math.cos(angle) - y * Math.sin(angle), ly = x * Math.sin(angle) + y * Math.cos(angle)
  return (lx / part.s[0]) ** 2 + (ly / part.s[1]) ** 2 + ((point.z - part.p[2]) / part.s[2]) ** 2 <= 1.015
}
for (let species = 0; species < 12; species++) {
  const parts = plushParts(species), connected = new Set([0])
  const samples = parts.map(part => {
    const points = [new Vector3(...part.p)]
    for (let row = 0; row <= 12; row++) for (let col = 0; col < 24; col++) {
      const theta = row / 12 * Math.PI, phi = col / 24 * Math.PI * 2
      points.push(new Vector3(Math.sin(theta) * Math.cos(phi) * part.s[0], Math.cos(theta) * part.s[1], Math.sin(theta) * Math.sin(phi) * part.s[2])
        .applyAxisAngle(new Vector3(0, 0, 1), part.tilt ?? 0).add(new Vector3(...part.p)))
    }
    return points
  })
  for (let pass = 0; pass < parts.length; pass++) {
    for (let i = 0; i < parts.length; i++) if (!connected.has(i)) {
      for (const j of connected) if (samples[i].some(p => inside(parts[j], p)) || samples[j].some(p => inside(parts[i], p))) { connected.add(i); break }
    }
  }
  assert.equal(connected.size, parts.length, `${SPECIES[species].english}: no floating features`)
}

for (let openness = 0; openness <= 1; openness += .05) {
  const fingers = [0, 1, 2].map(i => fingerPoints(openness, i))
  for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) {
    assert(fingers[i][2].distanceTo(fingers[j][2]) > .2, 'three tips stay separate')
  }
}
const pile = new ClawGame(seededRandom(11))
assert.equal(pile.toys.length, TOY_COUNT)
pile.settle(480)
const hulls = SPECIES.map((_, i) => plushHull(i))
let lowest = Infinity, above = 0, chute = 0
for (const toy of pile.toys) {
  const p = toy.body.translation(), r = toy.body.rotation()
  const q = new Quaternion(r.x, r.y, r.z, r.w), vertices = hulls[toy.species]
  if (p.y < FLOOR_Y) { chute++; continue }
  above++
  for (let i = 0; i < vertices.length; i += 3) {
    const point = new Vector3(vertices[i], vertices[i + 1], vertices[i + 2]).applyQuaternion(q).add(p)
    if (Math.abs(point.x) > .82 || point.z < 1.08) lowest = Math.min(lowest, point.y)
  }
}
assert(lowest > FLOOR_Y - .045, `no floor penetration: ${lowest}`)
assert.equal(above, 60, 'all 60 toys settle inside bay')
console.log('Pile: bodies', above, 'floor minimum', lowest, 'chute', chute)
pile.dispose()

function single(random) {
  const game = new ClawGame(random, 1), toy = game.toys[0]
  toy.body.setTranslation({ x: 0, y: 2.8, z: -.4 }, true)
  toy.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true)
  game.settle(180)
  const p = toy.body.translation(); game.claw.x = p.x; game.claw.z = p.z
  return game
}
const win = single(() => 0)
// An off-center but stable grip must recenter before approaching the front glass.
win.claw.x -= .1; win.claw.z -= .4
let awarded = 0
win.onPrize = () => awarded++
assert(win.start()); assert(!win.start(), 'cannot start twice')
const initial = { ...win.claw }; win.move(1, 1, 100)
assert.deepEqual(win.claw, initial, 'movement locked immediately')
const phases = new Set(); let sawHeld = false
for (let i = 0; i < 1800; i++) {
  win.update(1 / 60); phases.add(win.phase); sawHeld ||= !!win.held
  if (win.phase === 'ready') break
}
assert(sawHeld, 'in-range toy grabbed')
assert.equal(awarded, 1, 'stable toy falls through real chute and is awarded once')
assert.equal(win.phase, 'ready', 'cycle returns control')
assert.deepEqual([...phases], ['lowering', 'closing', 'lifting', 'travel', 'opening', 'delivery', 'returning', 'ready'])
for (let i = 0; i < 120; i++) win.update(1 / 60)
assert.equal(awarded, 1, 'award stays exact-once')
assert(win.toys[0].removed, 'collected toy cannot leave an invisible collider in the exit')
win.dispose()
const slip = single(() => .999)
slip.start(); let picked = false, droppedOnLift = false
for (let i = 0; i < 1800; i++) {
  slip.update(1 / 60)
  if (slip.held) picked = true
  if (picked && !slip.held && slip.phase === 'lifting') droppedOnLift = true
  if (slip.phase === 'ready') break
}
assert(droppedOnLift, 'unstable hold releases during lift')
assert(slip.toys[0].body.translation().y > FLOOR_Y, 'slipped toy lands back in bay')
assert.equal(slip.phase, 'ready')
slip.dispose()
console.log('PASS: connected rigid-body pile, floor collision, separate 3-prong tips, full automatic cycle, locked input, stable delivery, unstable drop')
