import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { seededRandom, TetrisGame } from '../src/tetris/model.ts'
import { tetrisMiddleware } from '../server/tetris-server.mjs'

function playToGameOver(seed) {
  const game = new TetrisGame(seededRandom(seed))
  const log = []
  game.start()
  for (let count = 0; game.phase !== 'over' && count < 150; count++) {
    if (game.phase === 'playing') {
      log.push([5, 0])
      game.hardDrop()
    }
    for (let frame = 0; frame < 4 && game.phase !== 'over'; frame++) {
      log.push([0, 50])
      game.update(.05)
    }
  }
  assert.equal(game.phase, 'over', 'test game reaches a real game over')
  return { log, score: game.score }
}

const directory = mkdtempSync(join(tmpdir(), 'tetris-leaderboard-'))
const databasePath = join(directory, 'scores.sqlite')
const service = tetrisMiddleware({ databasePath })
const server = createServer((request, response) => service.middleware(request, response, () => {
  response.writeHead(404)
  response.end()
}))

try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}`
  async function post(path, body, origin = base) {
    return fetch(`${base}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: origin },
      body: JSON.stringify(body),
    })
  }
  async function submit(nickname) {
    const started = await post('/api/tetris/start', { nickname })
    assert.equal(started.status, 200)
    const { token, seed: serverSeed } = await started.json()
    const { log, score } = playToGameOver(serverSeed)
    const saved = await post('/api/tetris/score', { token, log })
    const responseText = await saved.text()
    assert.equal(saved.status, 200, responseText)
    const result = JSON.parse(responseText)
    assert.equal(result.score, score, 'server independently reproduces the score')
    return score
  }

  assert.equal((await post('/api/tetris/start', { nickname: 'Player' }, 'https://other.invalid')).status, 403)
  assert.equal((await post('/api/tetris/start', { nickname: '   ' })).status, 400)
  const unfinished = await post('/api/tetris/start', { nickname: 'Incomplete' })
  const { token: unfinishedToken } = await unfinished.json()
  const rejected = await post('/api/tetris/score', { token: unfinishedToken, log: [] })
  assert.equal(rejected.status, 422, 'unfinished or fabricated score submissions are rejected')
  assert.equal((await post('/api/tetris/score', { token: unfinishedToken, log: [] })).status, 401, 'each game token can only be submitted once')
  const tooFast = await post('/api/tetris/start', { nickname: 'TooFast' })
  const { token: tooFastToken } = await tooFast.json()
  const speedRejected = await post('/api/tetris/score', { token: tooFastToken, log: Array.from({ length: 25 }, () => [1, 0]) })
  assert.equal(speedRejected.status, 422, 'impossible input rates are rejected')
  const repeatedScores = []
  repeatedScores.push(await submit('Arcade'))
  repeatedScores.push(await submit('arcade'))
  const samePlayer = await (await fetch(`${base}/api/tetris/leaderboard?nickname=ARCADE`)).json()
  assert.equal(samePlayer.entries.filter(row => row.nickname.toLowerCase() === 'arcade').length, 1)
  assert.equal(samePlayer.player.score, Math.max(...repeatedScores), 'a returning nickname keeps only its best score')
  const scores = []
  for (let index = 0; index < 11; index++) scores.push(await submit(`Guest${index}`))
  const board = await (await fetch(`${base}/api/tetris/leaderboard`)).json()
  assert.equal(board.entries.length, 10, 'leaderboard is limited to ten entries')
  assert.deepEqual(board.entries.map(row => row.score), [...board.entries.map(row => row.score)].sort((a, b) => b - a))
  assert.equal(board.entries[0].score, Math.max(...scores, ...repeatedScores))

  console.log('PASS: shared SQLite top 10, nickname best-score updates, same-origin checks, and server-side game replay validation')
} finally {
  await new Promise(resolve => server.close(resolve))
  service.close()
  try {
    const persistedDb = new DatabaseSync(databasePath)
    assert.ok(persistedDb.prepare('SELECT COUNT(*) AS count FROM tetris_scores').get().count >= 12, 'scores survive a server restart')
    persistedDb.close()
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}
