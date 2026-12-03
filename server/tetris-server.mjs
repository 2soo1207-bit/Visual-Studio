import { randomBytes } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { seededRandom, TetrisGame } from '../src/tetris/model.ts'

const SESSION_TTL = 20 * 60 * 1000
const MAX_ACTIVE_RUNS = 1000
const MAX_LOG_ENTRIES = 50_000
const MAX_GAME_SECONDS = 10 * 60
const MAX_BODY_BYTES = 2 * 1024 * 1024
const ACTIONS = new Map([
  [1, game => game.move(-1)],
  [2, game => game.move(1)],
  [3, game => game.softDrop()],
  [4, game => game.rotate()],
  [5, game => game.hardDrop()],
  [6, game => game.toggle()],
])

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status }
}

function normalizeNickname(value) {
  if (typeof value !== 'string') throw new HttpError(400, '닉네임을 입력해 주세요.')
  const nickname = value.normalize('NFKC').trim()
  const length = [...nickname].length
  if (length < 1 || length > 12 || /\p{Cc}/u.test(nickname)) {
    throw new HttpError(400, '닉네임은 공백을 제외하고 1~12자로 입력해 주세요.')
  }
  return { nickname, key: nickname.toLocaleLowerCase('en-US') }
}

function send(res, status, value) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(JSON.stringify(value))
}

async function readJson(req) {
  let bytes = 0
  const chunks = []
  for await (const chunk of req) {
    bytes += chunk.length
    if (bytes > MAX_BODY_BYTES) throw new HttpError(413, '요청이 너무 큽니다.')
    chunks.push(chunk)
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) }
  catch { throw new HttpError(400, '잘못된 요청입니다.') }
}

function replay(seed, log) {
  if (!Array.isArray(log) || log.length > MAX_LOG_ENTRIES) throw new HttpError(400, '게임 기록 형식이 올바르지 않습니다.')
  const game = new TetrisGame(seededRandom(seed))
  game.start()
  let seconds = 0
  const actionBuckets = new Map()
  for (const entry of log) {
    if (game.phase === 'over') throw new HttpError(422, '게임오버 뒤의 입력이 포함되어 있습니다.')
    if (!Array.isArray(entry) || entry.length !== 2 || !Number.isInteger(entry[0])) {
      throw new HttpError(400, '게임 기록 형식이 올바르지 않습니다.')
    }
    if (entry[0] === 0) {
      const milliseconds = entry[1]
      if (typeof milliseconds !== 'number' || !Number.isFinite(milliseconds) || milliseconds < 0 || milliseconds > 50) {
        throw new HttpError(422, '게임 시간 기록이 올바르지 않습니다.')
      }
      seconds += milliseconds / 1000
      if (seconds > MAX_GAME_SECONDS) throw new HttpError(422, '게임 시간이 제한을 초과했습니다.')
      game.update(milliseconds / 1000)
    } else {
      const action = ACTIONS.get(entry[0])
      if (!action || entry[1] !== 0) throw new HttpError(400, '지원하지 않는 게임 입력입니다.')
      const bucket = Math.floor(seconds)
      const counts = actionBuckets.get(bucket) ?? { total: 0, drops: 0 }
      counts.total++
      if (entry[0] === 5) counts.drops++
      if (counts.total > 24 || counts.drops > 8) throw new HttpError(422, '게임 입력 속도가 제한을 초과했습니다.')
      actionBuckets.set(bucket, counts)
      action(game)
    }
  }
  if (game.phase !== 'over') throw new HttpError(422, '게임오버 기록이 확인되지 않았습니다.')
  return { score: game.score, lines: game.lines, duration: seconds }
}

export function tetrisMiddleware({ databasePath = process.env.TETRIS_DB_PATH ?? resolve('data/tetris.sqlite'), clock = Date.now } = {}) {
  mkdirSync(dirname(databasePath), { recursive: true })
  const database = new DatabaseSync(databasePath)
  database.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS tetris_scores (
      nickname_key TEXT PRIMARY KEY,
      nickname TEXT NOT NULL,
      score INTEGER NOT NULL CHECK (score >= 0),
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS tetris_scores_order
      ON tetris_scores(score DESC, updated_at ASC, nickname_key ASC);
  `)
  const sessions = new Map()
  const startsByAddress = new Map()
  const selectTop = database.prepare('SELECT nickname, nickname_key, score, updated_at FROM tetris_scores ORDER BY score DESC, updated_at ASC, nickname_key ASC LIMIT 10')
  const selectPlayer = database.prepare('SELECT nickname, nickname_key, score, updated_at FROM tetris_scores WHERE nickname_key = ?')
  const selectAhead = database.prepare(`
    SELECT COUNT(*) AS ahead FROM tetris_scores
    WHERE score > ? OR (score = ? AND (updated_at < ? OR (updated_at = ? AND nickname_key < ?)))
  `)
  const saveScore = database.prepare(`
    INSERT INTO tetris_scores (nickname_key, nickname, score, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(nickname_key) DO UPDATE SET
      nickname = excluded.nickname,
      score = excluded.score,
      updated_at = excluded.updated_at
    WHERE excluded.score > tetris_scores.score
  `)
  const publicRow = row => ({ nickname: row.nickname, score: row.score })
  function leaderboard(nickname) {
    const top = selectTop.all().map(publicRow)
    if (!nickname) return { entries: top, player: null }
    const current = selectPlayer.get(nickname.key)
    if (!current) return { entries: top, player: null }
    const ahead = selectAhead.get(current.score, current.score, current.updated_at, current.updated_at, current.nickname_key).ahead
    return { entries: top, player: { ...publicRow(current), rank: ahead + 1 } }
  }

  const middleware = async (req, res, next) => {
    const url = new URL(req.url, 'http://localhost')
    if (!url.pathname.startsWith('/api/tetris/')) return next()
    try {
      if (req.method !== 'GET') {
        const origin = req.headers.origin
        if (origin) {
          try {
            if (new URL(origin).host !== req.headers.host) throw new HttpError(403, '같은 주소에서 접속해 주세요.')
          } catch (error) {
            if (error instanceof HttpError) throw error
            throw new HttpError(403, '같은 주소에서 접속해 주세요.')
          }
        }
      }

      for (const [token, run] of sessions) if (clock() - run.createdAt > SESSION_TTL) sessions.delete(token)

      if (url.pathname === '/api/tetris/leaderboard' && req.method === 'GET') {
        const query = url.searchParams.get('nickname')
        return send(res, 200, leaderboard(query ? normalizeNickname(query) : null))
      }

      if (url.pathname === '/api/tetris/start' && req.method === 'POST') {
        const { nickname, key } = normalizeNickname((await readJson(req)).nickname)
        const address = req.socket.remoteAddress ?? 'unknown'
        const attempts = (startsByAddress.get(address) ?? []).filter(time => clock() - time < 60_000)
        if (attempts.length >= 30) throw new HttpError(429, '새 게임 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.')
        attempts.push(clock())
        startsByAddress.set(address, attempts)
        if (sessions.size >= MAX_ACTIVE_RUNS) throw new HttpError(503, '진행 중인 게임이 많습니다. 잠시 후 다시 시도해 주세요.')
        const seed = randomBytes(4).readUInt32LE()
        const token = randomBytes(32).toString('hex')
        sessions.set(token, { nickname, key, seed, createdAt: clock() })
        return send(res, 200, { token, seed, nickname, leaderboard: leaderboard({ key }) })
      }

      if (url.pathname === '/api/tetris/score' && req.method === 'POST') {
        const data = await readJson(req)
        if (typeof data.token !== 'string' || !/^[a-f0-9]{64}$/u.test(data.token)) throw new HttpError(401, '게임 세션이 만료되었습니다.')
        const run = sessions.get(data.token)
        if (!run) throw new HttpError(401, '게임 세션이 만료되었거나 이미 제출되었습니다.')
        sessions.delete(data.token)
        const verified = replay(run.seed, data.log)
        saveScore.run(run.key, run.nickname, verified.score, clock())
        return send(res, 200, { score: verified.score, lines: verified.lines, leaderboard: leaderboard({ key: run.key }) })
      }

      throw new HttpError(404, '요청을 찾지 못했습니다.')
    } catch (error) {
      const status = error instanceof HttpError ? error.status : 400
      if (!(error instanceof HttpError)) console.error('Tetris leaderboard request failed.', error)
      return send(res, status, { error: error.message ?? '요청을 처리하지 못했습니다.' })
    }
  }

  return { middleware, close() { database.close(); sessions.clear(); startsByAddress.clear() } }
}

export function tetrisPlugin() {
  return {
    name: 'persistent-tetris-leaderboard',
    configureServer(server) {
      const service = tetrisMiddleware()
      server.middlewares.use(service.middleware)
      server.httpServer?.once('close', service.close)
    },
    configurePreviewServer(server) {
      const service = tetrisMiddleware()
      server.middlewares.use(service.middleware)
      server.httpServer.once('close', service.close)
    },
  }
}
