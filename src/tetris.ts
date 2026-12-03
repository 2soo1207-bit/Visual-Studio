import './tetris/style.css'
import { RetroAudio } from './tetris/audio.ts'
import { LCDScreen } from './tetris/lcd.ts'
import { seededRandom, TetrisGame } from './tetris/model.ts'
import type { TetrisKey, TetrisRenderer } from './tetris/renderer.ts'

const controls: TetrisKey[] = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Enter', 'KeyR']
const repeatable = new Set<TetrisKey>(['ArrowLeft', 'ArrowRight', 'ArrowDown'])
const TICK_MS = 25
const TICK_SECONDS = TICK_MS / 1000
const keyActions: Partial<Record<TetrisKey, number>> = {
  ArrowLeft: 1, ArrowRight: 2, ArrowDown: 3, ArrowUp: 4, Space: 5, Enter: 6,
}
const ignoredTargets = 'input, textarea, select, [contenteditable="true"]'
type ScoreRow = { nickname: string; score: number }
type Leaderboard = { entries: ScoreRow[]; player: (ScoreRow & { rank: number }) | null }

async function requestJson<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(path, body === undefined ? { cache: 'no-store' } : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const result = await response.json() as T & { error?: string }
  if (!response.ok) throw new Error(result.error ?? '서버 요청을 처리하지 못했습니다.')
  return result
}

function nicknameKey(nickname: string) {
  return nickname.normalize('NFKC').trim().toLocaleLowerCase('en-US')
}

export function createTetrisRoom(root: HTMLElement) {
  root.innerHTML = `
    <div class="tetris-stage">
      <div class="tetris-device" aria-label="노란색 3D 휴대용 테트리스 게임기"></div>
      <div class="tetris-tools">
        <button class="tetris-front" type="button" aria-label="게임기를 정면으로 돌리기" title="정면 보기">↺</button>
      </div>
      <aside class="tetris-leaderboard" aria-label="테트리스 온라인 랭킹">
        <div class="tetris-leader-title"><span>ARCADE RECORDS</span><strong>LEADERBOARD</strong></div>
        <div class="tetris-current" aria-live="polite">
          <span class="tetris-current-label">CURRENT PLAYER</span>
          <div><strong class="tetris-current-name">—</strong><span class="tetris-current-rank">—</span></div>
          <b class="tetris-current-score">000000</b>
        </div>
        <div class="tetris-rank-head"><span>RANK</span><span>PLAYER</span><span>SCORE</span></div>
        <ol class="tetris-rank-list" aria-live="polite"></ol>
        <p class="tetris-rank-status" role="status">온라인 랭킹을 불러오는 중…</p>
        <span class="tetris-board-foot">TOP 10 · VERIFIED SCORES</span>
      </aside>
      <form class="tetris-start-panel">
        <span class="tetris-panel-kicker">RETRO ARCADE</span>
        <label for="tetris-nickname">NICKNAME</label>
        <input id="tetris-nickname" name="nickname" type="text" maxlength="12" minlength="1" autocomplete="nickname" required aria-label="닉네임">
        <button class="tetris-start-button" type="submit">START</button>
        <p class="tetris-form-status" role="status">닉네임을 입력하고 시작하세요.</p>
      </form>
      <p class="tetris-error" role="alert" hidden></p>
      <div class="tetris-sr-controls" aria-label="게임기 버튼">
        ${controls.map(key => `<button type="button" data-tetris-key="${key}" aria-label="${key === 'KeyR' ? '재시작' : key === 'Enter' ? '시작 또는 일시정지' : key === 'Space' ? '블록 즉시 떨어뜨리기' : `${key.replace('Arrow', '')} 블록 이동`}"></button>`).join('')}
      </div>
    </div>
  `
  const stage = root.querySelector<HTMLElement>('.tetris-device')!
  const error = root.querySelector<HTMLElement>('.tetris-error')!
  const frontButton = root.querySelector<HTMLButtonElement>('.tetris-front')!
  const startPanel = root.querySelector<HTMLFormElement>('.tetris-start-panel')!
  const nicknameInput = root.querySelector<HTMLInputElement>('#tetris-nickname')!
  const startButton = root.querySelector<HTMLButtonElement>('.tetris-start-button')!
  const formStatus = root.querySelector<HTMLElement>('.tetris-form-status')!
  const rankList = root.querySelector<HTMLOListElement>('.tetris-rank-list')!
  const rankStatus = root.querySelector<HTMLElement>('.tetris-rank-status')!
  const currentName = root.querySelector<HTMLElement>('.tetris-current-name')!
  const currentRank = root.querySelector<HTMLElement>('.tetris-current-rank')!
  const currentScore = root.querySelector<HTMLElement>('.tetris-current-score')!
  const srButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-tetris-key]')]
  const game = new TetrisGame()
  const lcd = new LCDScreen()
  const audio = new RetroAudio()
  const held = new Map<TetrisKey, number>()
  const log: [number, number][] = []
  let renderer: TetrisRenderer | null = null
  let active = false
  let initializing: Promise<void> | null = null
  let frameId = 0
  let previousFrame = 0
  let accumulator = 0
  let runToken: string | null = null
  let elapsed = 0
  let pending = false
  let submitted = false
  let currentNickname = ''
  let leaderboard: Leaderboard = { entries: [], player: null }
  let pollId = 0
  let nicknameTimer = 0

  function drawLeaderboard() {
    const key = nicknameKey(currentNickname || nicknameInput.value)
    const rows = [...leaderboard.entries]
    const currentEntry = leaderboard.player
    rankList.replaceChildren()
    rows.forEach((entry, index) => {
      const item = document.createElement('li')
      item.className = `tetris-rank-row${key && nicknameKey(entry.nickname) === key ? ' is-current' : ''}`
      const rank = document.createElement('span')
      rank.textContent = String(index + 1).padStart(2, '0')
      const name = document.createElement('span')
      name.className = 'tetris-rank-name'
      name.textContent = entry.nickname
      const score = document.createElement('b')
      score.textContent = String(entry.score).padStart(6, '0')
      item.append(rank, name, score)
      rankList.append(item)
    })
    if (!rows.length) {
      const empty = document.createElement('li')
      empty.className = 'tetris-rank-empty'
      empty.textContent = 'NO RECORDS YET'
      rankList.append(empty)
    }
    if (currentNickname) {
      currentName.textContent = currentNickname
      currentRank.textContent = currentEntry ? `#${String(currentEntry.rank).padStart(2, '0')}` : 'UNRANKED'
    } else {
      currentName.textContent = '—'
      currentRank.textContent = '—'
    }
    currentScore.textContent = String(game.score).padStart(6, '0')
  }

  async function refreshLeaderboard(nickname = currentNickname || nicknameInput.value) {
    try {
      const query = nickname ? `?nickname=${encodeURIComponent(nickname)}` : ''
      leaderboard = await requestJson<Leaderboard>(`/api/tetris/leaderboard${query}`)
      rankStatus.textContent = leaderboard.entries.length ? 'SERVER VERIFIED · LIVE' : '첫 기록을 남겨보세요'
      drawLeaderboard()
    } catch (cause) {
      rankStatus.textContent = '온라인 랭킹에 연결할 수 없습니다.'
      console.error('Unable to load the Tetris leaderboard.', cause)
    }
  }

  function updateCurrentScore() {
    currentScore.textContent = String(game.score).padStart(6, '0')
    if (runToken) currentRank.textContent = 'PLAYING'
  }

  async function finishRun() {
    if (!runToken || submitted) return
    submitted = true
    const token = runToken
    runToken = null
    formStatus.textContent = '기록을 서버에서 검증하고 있습니다…'
    startButton.disabled = true
    try {
      const result = await requestJson<{ score: number; lines: number; leaderboard: Leaderboard }>('/api/tetris/score', { token, log })
      game.score = result.score
      game.lines = result.lines
      game.highScore = result.leaderboard.player?.score ?? result.score
      leaderboard = result.leaderboard
      formStatus.textContent = `검증 완료 · ${result.score.toLocaleString()}점 기록`
      rankStatus.textContent = 'SERVER VERIFIED · LIVE'
      updateCurrentScore()
      drawLeaderboard()
    } catch (cause) {
      formStatus.textContent = cause instanceof Error ? `기록 저장 실패: ${cause.message}` : '기록 저장에 실패했습니다.'
      console.error('Unable to verify and save the Tetris score.', cause)
      void refreshLeaderboard()
    } finally {
      startPanel.hidden = false
      startButton.disabled = false
      startButton.textContent = 'PLAY AGAIN'
    }
  }

  game.onEvent = event => {
    audio.play(event)
    if (event === 'over') void finishRun()
  }

  function recordAction(key: TetrisKey) {
    const action = keyActions[key]
    if (!runToken || action === undefined) return
    log.push([action, 0])
    switch (key) {
      case 'ArrowLeft': game.move(-1); break
      case 'ArrowRight': game.move(1); break
      case 'ArrowDown': game.softDrop(); break
      case 'ArrowUp': game.rotate(); break
      case 'Space': game.hardDrop(); break
      case 'Enter':
        accumulator = 0
        game.toggle()
        clearHeld()
        break
    }
  }

  function setPressed(key: TetrisKey, pressed: boolean) {
    renderer?.setButtonPressed(key, pressed)
    srButtons.find(button => button.dataset.tetrisKey === key)?.classList.toggle('is-pressed', pressed)
    if (pressed) {
      audio.unlock()
      if (key === 'KeyR') {
        void beginRun(currentNickname)
        return
      }
      recordAction(key)
      if (repeatable.has(key)) held.set(key, performance.now() + (key === 'ArrowDown' ? 45 : 160))
    } else {
      held.delete(key)
    }
  }

  function clearHeld() {
    for (const key of controls) {
      renderer?.setButtonPressed(key, false)
      srButtons.find(button => button.dataset.tetrisKey === key)?.classList.remove('is-pressed')
    }
    held.clear()
  }

  function animate(now: number) {
    frameId = 0
    if (!active || document.hidden) return
    const dt = Math.min((now - previousFrame) / 1000, .05)
    previousFrame = now
    if (runToken && game.phase !== 'paused') {
      accumulator += dt
      while (accumulator >= TICK_SECONDS && runToken) {
        log.push([0, TICK_MS])
        elapsed += TICK_SECONDS
        game.update(TICK_SECONDS)
        accumulator -= TICK_SECONDS
      }
      for (const [key, next] of [...held]) {
        if (game.phase !== 'playing') {
          clearHeld()
          break
        }
        if (now < next) continue
        if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowDown') recordAction(key)
        if (held.has(key)) held.set(key, now + (key === 'ArrowDown' ? 45 : 52))
      }
      updateCurrentScore()
    }
    renderer?.render(elapsed, audio.enabled)
    frameId = requestAnimationFrame(animate)
  }

  function resume() {
    if (!active || document.hidden || !renderer || frameId) return
    previousFrame = performance.now()
    frameId = requestAnimationFrame(animate)
  }

  async function beginRun(nickname: string) {
    if (pending) return
    const normalized = nickname.normalize('NFKC').trim()
    if (!normalized || [...normalized].length > 12 || /\p{Cc}/u.test(normalized)) {
      formStatus.textContent = '닉네임은 공백을 제외하고 1~12자로 입력해 주세요.'
      nicknameInput.focus()
      return
    }
    pending = true
    startButton.disabled = true
    startButton.textContent = 'CONNECTING…'
    formStatus.textContent = '게임 세션을 준비하고 있습니다…'
    try {
      const result = await requestJson<{ token: string; seed: number; nickname: string; leaderboard: Leaderboard }>('/api/tetris/start', { nickname: normalized })
      runToken = result.token
      currentNickname = result.nickname
      leaderboard = result.leaderboard
      game.resetRandom(seededRandom(result.seed))
      game.highScore = leaderboard.player?.score ?? 0
      game.start()
      log.length = 0
      elapsed = 0
      accumulator = 0
      submitted = false
      startPanel.hidden = true
      error.hidden = true
      drawLeaderboard()
      resume()
    } catch (cause) {
      formStatus.textContent = cause instanceof Error ? cause.message : '게임을 시작하지 못했습니다.'
      console.error('Unable to start a verified Tetris game.', cause)
    } finally {
      pending = false
      startButton.disabled = false
      startButton.textContent = 'START'
    }
  }

  async function initialize() {
    if (renderer || initializing) return initializing
    error.hidden = true
    initializing = import('./tetris/renderer.ts').then(({ TetrisRenderer }) => {
      renderer = new TetrisRenderer(stage, game, lcd, setPressed)
      frontButton.addEventListener('click', () => renderer?.front())
      renderer.render(0, audio.enabled)
      if (active) resume()
    }).catch((cause: unknown) => {
      error.textContent = '3D 게임기를 불러오지 못했습니다. WebGL 지원을 확인한 뒤 다시 시도해 주세요.'
      error.hidden = false
      console.error('Unable to initialize the 3D Tetris console.', cause)
      initializing = null
    })
    return initializing
  }

  function keyDown(event: KeyboardEvent) {
    if (!active || !controls.includes(event.code as TetrisKey) || (event.target instanceof HTMLElement && event.target.matches(ignoredTargets))) return
    const key = event.code as TetrisKey
    if (key === 'Enter' && !runToken) return
    event.preventDefault()
    if (held.has(key) || srButtons.find(button => button.dataset.tetrisKey === key)?.classList.contains('is-pressed')) return
    setPressed(key, true)
  }

  function keyUp(event: KeyboardEvent) {
    const key = event.code as TetrisKey
    if (controls.includes(key)) setPressed(key, false)
  }

  function blur() { clearHeld() }
  function visibility() {
    if (document.hidden) clearHeld()
    else resume()
  }

  startPanel.addEventListener('submit', event => {
    event.preventDefault()
    void beginRun(nicknameInput.value)
  })
  nicknameInput.addEventListener('input', () => {
    currentNickname = nicknameInput.value.normalize('NFKC').trim()
    drawLeaderboard()
    window.clearTimeout(nicknameTimer)
    nicknameTimer = window.setTimeout(() => { if (!runToken) void refreshLeaderboard(currentNickname) }, 250)
  })
  for (const button of srButtons) {
    const key = button.dataset.tetrisKey as TetrisKey
    button.addEventListener('pointerdown', event => { event.preventDefault(); if (!button.classList.contains('is-pressed')) setPressed(key, true) })
    button.addEventListener('pointerup', () => setPressed(key, false))
    button.addEventListener('pointercancel', () => setPressed(key, false))
    button.addEventListener('click', event => { if (event.detail === 0) setPressed(key, true) })
    button.addEventListener('blur', () => setPressed(key, false))
  }
  window.addEventListener('keydown', keyDown)
  window.addEventListener('keyup', keyUp)
  window.addEventListener('blur', blur)
  document.addEventListener('visibilitychange', visibility)
  drawLeaderboard()

  return {
    async activate() {
      active = true
      await initialize()
      void refreshLeaderboard()
      if (!pollId) pollId = window.setInterval(() => { if (active) void refreshLeaderboard() }, 15_000)
      resume()
    },
    deactivate() {
      active = false
      if (runToken && (game.phase === 'playing' || game.phase === 'clearing')) {
        log.push([6, 0])
        accumulator = 0
        game.toggle()
      }
      clearHeld()
      cancelAnimationFrame(frameId); frameId = 0
      if (pollId) window.clearInterval(pollId)
      pollId = 0
      window.clearTimeout(nicknameTimer)
    },
  }
}
