import assert from 'node:assert/strict'
import { BOTANICALS, VESSELS, ArrangementHistory, copy, initialArrangement, newStem, randomArrangement } from '../src/ikebana/model.ts'
import { makeBotanical, makeVessel, stemCurve, disposeGeometry } from '../src/ikebana/botanicals.ts'
import { Box3 } from 'three'

const initial = initialArrangement()
const history = new ArrangementHistory(copy(initial))
const before = copy(history.current)
history.current.stems[0].bend = .72
history.current.stems[0].depth = .55
history.commit(before)
assert.equal(history.canUndo, true)
history.undo()
assert.deepEqual(history.current, initial)
history.redo()
assert.equal(history.current.stems[0].bend, .72)
assert.equal(history.current.stems[0].depth, .55)
const snapshot = copy(history.current)
history.commit(snapshot)
history.undo()
assert.deepEqual(history.current, initial, 'unchanged gestures do not consume undo entries')
history.redo()
const branch = copy(history.current)
history.current.stems = []
history.commit(branch)
assert.equal(history.canRedo, false)
history.undo()
assert.equal(history.current.stems.length, initial.stems.length, 'reset is reversible')

for (const definition of BOTANICALS) {
  const stem = newStem(definition.id, { seed: .4 })
  const group = makeBotanical(stem)
  const box = new Box3().setFromObject(group)
  assert.ok(!box.isEmpty(), definition.id)
  group.traverse(object => {
    if (!object.geometry) return
    for (const name of ['position', 'normal', 'color']) {
      const attribute = object.geometry.getAttribute(name)
      if (attribute) assert.ok([...attribute.array].every(Number.isFinite), `${definition.id} ${name}`)
    }
  })
  const start = stemCurve(stem).getPoint(0)
  assert.equal(start.length(), 0, 'stem edits preserve the insertion point')
  const bent = stemCurve({ ...stem, bend: .9 }).getPoint(1)
  const straight = stemCurve({ ...stem, bend: 0 }).getPoint(1)
  assert.ok(Math.abs(bent.x - straight.x) > .5, 'bend changes actual stem geometry')
  const extended = stemCurve({ ...stem, length: 1.5 }).getPoint(1)
  assert.ok(extended.y > straight.y * 1.4)
  disposeGeometry(group)
}
for (const definition of VESSELS) {
  const vessel = makeVessel(definition.id)
  assert.equal(vessel.userData.height, definition.height)
  assert.ok(!new Box3().setFromObject(vessel).isEmpty())
  disposeGeometry(vessel)
}
for (let i = 0; i < 30; i++) {
  const random = randomArrangement(initial)
  assert.equal(random.vessel, initial.vessel)
  assert.equal(random.stems.length, 5)
  assert.ok(random.stems.some(s => s.angle > 0) && random.stems.some(s => s.angle < 0))
  assert.equal(new Set(random.stems.map(s => s.id)).size, 5)
}
console.log('PASS: history, reversible reset, 26 finite 3D botanicals, independent bend/length, 8 vessels, asymmetric random arrangements')
