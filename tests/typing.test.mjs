import assert from 'node:assert/strict'
import { decompose, HangulWordInput, WordDeck, WORDS } from '../src/typing/hangul.ts'
import { TypeFallGame, TYPE_WORLD, letterHitsActor } from '../src/typing/model.ts'

function random(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 } }
assert.deepEqual(decompose('하늘'), [...'ㅎㅏㄴㅡㄹ'])
assert.deepEqual(decompose('과일'), [...'ㄱㅗㅏㅇㅣㄹ'])
assert.deepEqual(decompose('읽다'), [...'ㅇㅣㄹㄱㄷㅏ'])
assert.deepEqual(decompose('왜'), [...'ㅇㅗㅐ'])
assert.deepEqual(decompose('하늘'.normalize('NFD')), decompose('하늘'))

const typing = new HangulWordInput('바다', () => '나무')
for (const text of ['ㅂ', '바', '받']) assert.equal(typing.accept(text).valid, true)
assert.equal(typing.count, 3, 'a transient final consonant may become the next initial')
assert.equal(typing.accept('바닥').valid, false, 'wrong final consonant cannot release a word')
assert.deepEqual(typing.accept('바다').completed, ['바다'])
assert.deepEqual(typing.accept('바다').completed, [], 'duplicate input/compositionend never releases twice')
assert.equal(typing.accept('바단').valid, true, 'the next word can recompose the previous final syllable')
assert.equal(typing.count, 1)
assert.equal(typing.commit('바단'), 'ㄴ', 'only the consumed prefix is removed after IME commit')
assert.equal(typing.accept('ㄴㅏ').count, 2)
assert.deepEqual(typing.accept('ㄴㅏ무').completed, ['나무'])
assert.equal(typing.commit('ㄴㅏ무'), '')
assert.equal(typing.accept('hello').valid, false)
assert.equal(typing.accept('나 무').valid, false)
typing.reset('과일')
for (const text of ['ㄱ', '고', '과', '광', '과이']) assert.equal(typing.accept(text).valid, true)
assert.deepEqual(typing.accept('과일').completed, ['과일'])
assert.equal(typing.commit('과일'), '')

const deck = new WordDeck(random(42))
const cycle = Array.from({ length: WORDS.length }, () => deck.next())
assert.equal(new Set(cycle).size, WORDS.length, 'no repeats until the word deck is exhausted')
assert.notEqual(deck.next(), cycle.at(-1), 'no repeated word at the deck boundary')

const game = new TypeFallGame(random(42))
game.release('하늘')
// Put this controlled volley over Osu to exercise avoidance independently of random spawn placement.
game.bodies.forEach((body, i) => { body.x = game.actorX + (i - 2) * 24 })
assert.equal(game.words, 1)
assert.equal(game.bodies.length, 5)
assert.ok(game.bodies.every(b => b.y < -30), 'every glyph starts above the screen')
const initial = game.bodies.map(b => ({ y: b.y, angle: b.angle, vy: b.vy }))
game.tick(.05)
assert.ok(game.bodies.every((b, i) => b.y > initial[i].y && b.vy > initial[i].vy && b.angle !== initial[i].angle), 'gravity and angular motion')
let peakDodgeSpeed = 0
for (let i = 0; i < 500; i++) {
  game.tick(1 / 120)
  peakDodgeSpeed = Math.max(peakDodgeSpeed, Math.abs(game.actorVelocity))
  assert.ok(game.bodies.every(b => b.vy <= TYPE_WORLD.maxFallSpeed), 'letter contacts respect the slower terminal speed')
}
assert.ok(peakDodgeSpeed > 300, 'Osu can reach the faster dodge speed')
assert.equal(game.phase, 'playing', 'one slow word is avoidable')
assert.ok(Math.abs(game.actorX - TYPE_WORLD.width / 2) > 40, 'the actor moves to avoid actual trajectories')

const crowded = new TypeFallGame(random(5))
for (let i = 0; i < 10; i++) crowded.release('동그라미')
// Allow the complete flight now that letters fall more slowly.
for (let i = 0; i < 720; i++) crowded.tick(1 / 120)
assert.equal(crowded.phase, 'over', 'rapid volleys can overwhelm the actor')
assert.ok(crowded.hit && letterHitsActor(crowded.hit, crowded.actorX), 'game over is caused by a geometric collision')
const stopped = crowded.elapsed, bodies = crowded.bodies.length
crowded.tick(.05); crowded.release('하늘')
assert.equal(crowded.elapsed, stopped)
assert.equal(crowded.bodies.length, bodies, 'no spawning after game over')
crowded.reset()
assert.equal(crowded.phase, 'ready'); assert.equal(crowded.words, 0); assert.equal(crowded.bodies.length, 0)
crowded.resize(480)
assert.equal(crowded.actorX, 240)
crowded.release('나비')
assert.ok(crowded.bodies.every(b => b.x >= 35 && b.x <= 445))
// Sustained real typing must leave time to play, including on a narrow touch viewport.
for (const width of [960, 480, 420]) {
  const survivor = new TypeFallGame(random(5)); survivor.resize(width)
  const words = ['나비', '하늘', '바다', '사과', '구름']; let entered = 0
  for (let frame = 0; frame < 600; frame++) {
    if (frame % 48 === 0) survivor.release(words[entered++ % words.length])
    survivor.tick(1 / 60)
  }
  assert.equal(survivor.phase, 'playing', `sustained typing stays playable for 10 seconds at width ${width}`)
  assert.equal(survivor.words, 13)
}
const settled = new TypeFallGame(random(42)); settled.release('하늘')
settled.bodies = [settled.bodies[0]]
Object.assign(settled.bodies[0], { x: settled.actorX, y: TYPE_WORLD.floor - settled.bodies[0].radius, vx: 0, vy: 0, grounded: true, landedAt: 0 })
settled.tick(1 / 120)
assert.equal(settled.phase, 'playing', 'spent letters on the floor cannot cause an unfair game over')
console.log('PASS: Hangul IME progression/recomposition, compound jamo, exact-once completion, word deck, gravity/rotation, automatic dodging, collision game over and restart')
