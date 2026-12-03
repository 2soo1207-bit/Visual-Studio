import assert from 'node:assert/strict'
import { KINDS, TetrisGame } from '../src/tetris/model.ts'

function random(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
}

const game = new TetrisGame(random(42))
game.start()
const firstBag = [game.piece.kind]
for (let index = 0; index < 6; index++) {
  assert.equal(game.hardDrop(), true)
  firstBag.push(game.piece.kind)
}
assert.equal(new Set(firstBag).size, KINDS.length, 'each seven-bag contains every block exactly once')

const moving = new TetrisGame(random(3))
moving.start()
const initialX = moving.piece.x
assert.equal(moving.move(-1), true)
assert.equal(moving.piece.x, initialX - 1)
assert.equal(moving.rotate(), true)
moving.toggle()
const pausedPiece = { ...moving.piece }
moving.update(1)
assert.deepEqual(moving.piece, pausedPiece, 'paused game does not advance')
moving.toggle()
assert.equal(moving.phase, 'playing')

const clearing = new TetrisGame(random(5))
clearing.start()
clearing.board = Array.from({ length: 20 }, () => Array(10).fill(0))
clearing.board[19][0] = clearing.board[19][1] = clearing.board[19][2] = 1
clearing.board[19][7] = clearing.board[19][8] = clearing.board[19][9] = 1
clearing.piece = { kind: 'I', x: 3, y: 17, rotation: 0 }
assert.equal(clearing.hardDrop(), true)
assert.equal(clearing.phase, 'clearing')
clearing.update(.21)
assert.equal(clearing.lines, 1)
assert.equal(clearing.phase, 'playing')
assert.ok(clearing.score >= 100, 'completed line awards points')
assert.equal(clearing.highScore, clearing.score, 'high score updates immediately')

clearing.phase = 'over'
clearing.toggle()
assert.equal(clearing.phase, 'playing', 'Enter starts a new game after game over')
console.log('PASS: seven-bag pieces, movement, rotation, pause, line clear scoring, high score and restart')
