import './typing/style.css'
import { OSU_CHARACTER } from './typing/character.ts'
import { decompose, HangulWordInput, WordDeck } from './typing/hangul.ts'
import { TYPE_WORLD, TypeFallGame } from './typing/model.ts'

const pauseIcon = '<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M7 5v10m6-10v10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>'
const playIcon = '<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m7 5 8 5-8 5V5Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>'
const resetIcon = '<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5 7a6 6 0 1 1-1 6M5 3v4h4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>'
const keyboardIcon = '<svg viewBox="0 0 24 18" fill="none" aria-hidden="true"><rect x="1" y="1" width="22" height="16" rx="3" stroke="currentColor"/><path d="M5 5h1m3 0h1m3 0h1m3 0h1M5 9h1m3 0h1m3 0h1m3 0h1M7 13h10" stroke="currentColor" stroke-linecap="round"/></svg>'
const PALETTE = ['#8a86b6', '#c08288', '#849d8b', '#b59b6b', '#7c98b0']

export function createTypingRoom(root: HTMLElement) {
  root.innerHTML = `
    <header class="type-header"><div class="type-brand"><span class="type-brand-mark" aria-hidden="true">ㄱ<span>ㅏ</span></span><div><h1>타자 낙하</h1><span>TYPE & FALL</span></div></div>
      <div class="type-header-actions"><button class="type-pause" type="button" aria-label="일시정지" title="일시정지">${pauseIcon}</button><button class="type-reset" type="button">${resetIcon}<span>다시하기</span></button></div>
    </header>
    <div class="type-playfield">
      <div class="type-field-meta"><span>KOREAN TYPING</span><div><span>완성 <b class="type-word-count">0</b></span><i></i><span>시간 <b class="type-time">00:00</b></span></div></div>
      <div class="type-prompt"><p class="type-word-label">제시 단어</p><div class="type-target" aria-hidden="true"></div><div class="type-jamo-progress" aria-hidden="true"></div><span class="sr-only type-target-label"></span></div>
      <label class="type-entry">${keyboardIcon}<span class="type-entry-label">클릭하여 한글 입력</span><span class="type-entry-dot" aria-hidden="true"></span><input class="type-input" type="text" lang="ko" inputmode="text" enterkeyhint="next" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" aria-label="제시 단어 입력" aria-describedby="type-input-guide"></label>
      <canvas class="type-canvas" aria-hidden="true"></canvas>
      <div class="type-floor" aria-hidden="true"></div><div class="type-actor"><span class="type-actor-shadow" aria-hidden="true"></span>${OSU_CHARACTER}</div>
      <div class="type-over" hidden><span class="type-over-tag">GAME OVER</span><h2>글자에 맞았어요</h2><p><b class="type-final-count">0</b>개 단어 · <span class="type-final-time">00:00</span></p><button class="type-restart" type="button">${resetIcon} 다시 시작</button></div>
    </div>
    <footer class="type-footer"><span id="type-input-guide">제시 단어만 입력 <i></i> 엔터 없이 낙하</span><span class="type-footer-right"><i></i> 오수는 자동으로 피해요</span></footer>
    <p class="type-announcement sr-only" role="status" aria-live="polite"></p>
  `
  const query = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector<T>(s)!
  const field = query('.type-playfield'), input = query<HTMLInputElement>('.type-input'), canvas = query<HTMLCanvasElement>('.type-canvas')
  const ctx = canvas.getContext('2d')!, actor = query('.type-actor'), head = query<SVGElement & HTMLElement>('.osu-head'), pupils = query<SVGElement & HTMLElement>('.osu-pupils')
  const pauseButton = query<HTMLButtonElement>('.type-pause'), restartButton = query<HTMLButtonElement>('.type-restart')
  const game = new TypeFallGame(), deck = new WordDeck(), typing = new HangulWordInput(deck.next(), () => deck.next())
  let active = false, paused = false, composing = false, lastValid = '', frameId = 0, lastTime = 0
  let scale = 1, width = 960, height = 660, hitStarted = 0, invalidTimer = 0, previouslyOver = false
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const announce = (text: string) => { query('.type-announcement').textContent = text }
  const timeLabel = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
  function refreshPrompt() {
    root.dataset.word = typing.target; root.dataset.progress = String(typing.count)
    let index = 0
    query('.type-target').innerHTML = [...typing.target].map(syllable => {
      const start = index; index += decompose(syllable).length
      return `<span class="${typing.count >= index ? 'is-done' : typing.count > start ? 'is-partial' : ''}">${syllable}</span>`
    }).join('')
    query('.type-jamo-progress').innerHTML = typing.steps.map((jamo, i) => `<span class="${i < typing.count ? 'is-done' : ''} ${typing.count > 0 && i === typing.count - 1 ? 'is-current' : ''}">${jamo}</span>`).join('')
    query('.type-target-label').textContent = `제시 단어 ${typing.target}`
    input.setAttribute('aria-label', `제시 단어 ${typing.target} 입력`)
  }
  function refreshState() {
    root.dataset.phase = game.phase; root.dataset.paused = String(paused); root.dataset.letterCount = String(game.bodies.length)
    query('.type-word-count').textContent = String(game.words)
    query('.type-time').textContent = timeLabel(game.elapsed)
    const focused = document.activeElement === input && !paused && game.phase !== 'over'
    root.classList.toggle('is-focused', focused); root.classList.toggle('is-paused', paused)
    query('.type-entry-label').textContent = paused ? '클릭하여 계속 입력' : focused ? '한글로 입력 중' : '클릭하여 한글 입력'
    pauseButton.innerHTML = paused ? playIcon : pauseIcon
    pauseButton.setAttribute('aria-label', paused ? '계속하기' : '일시정지'); pauseButton.title = paused ? '계속하기' : '일시정지'
    pauseButton.disabled = game.phase === 'over'
  }
  function clearError() { root.classList.remove('has-input-error'); clearTimeout(invalidTimer) }
  function markError() {
    root.classList.add('has-input-error'); clearTimeout(invalidTimer)
    invalidTimer = window.setTimeout(() => root.classList.remove('has-input-error'), 450)
  }
  function compactInput() {
    if (!typing.consumedCount) return
    input.value = typing.commit(lastValid); lastValid = input.value
  }
  function processInput() {
    if (!active || paused || game.phase === 'over') { input.value = lastValid; return }
    const result = typing.accept(input.value)
    if (!result.valid) {
      markError()
      if (!composing) { input.value = lastValid; input.setSelectionRange(input.value.length, input.value.length) }
      return
    }
    clearError(); lastValid = input.value
    for (const word of result.completed) { game.release(word); announce(`다음 단어 ${typing.target}`) }
    if (!composing) compactInput()
    refreshPrompt(); refreshState()
  }
  input.addEventListener('compositionstart', () => { composing = true })
  input.addEventListener('compositionend', () => { composing = false; processInput(); compactInput() })
  input.addEventListener('input', event => { if ((event as InputEvent).isComposing) composing = true; processInput() })
  input.addEventListener('beforeinput', event => {
    const e = event as InputEvent
    if (paused || game.phase === 'over' || /insertFrom(Paste|Drop)|insertLineBreak|insertParagraph/.test(e.inputType) || (!composing && typing.count === 0 && typing.consumedCount > 0 && e.inputType.startsWith('delete'))) e.preventDefault()
  })
  for (const name of ['paste', 'drop'] as const) input.addEventListener(name, e => { e.preventDefault(); markError(); announce('제시된 단어를 직접 입력해 주세요.') })
  input.addEventListener('keydown', event => { if (event.key === 'Enter' && !event.isComposing) event.preventDefault() })
  input.addEventListener('focus', () => { if (!active || game.phase === 'over') return; paused = false; input.setSelectionRange(input.value.length, input.value.length); refreshState() })
  input.addEventListener('blur', () => { if (active && game.phase === 'playing') paused = true; refreshState() })
  function focusInput() {
    if (!active || game.phase === 'over') return
    paused = false; input.focus({ preventScroll: true }); refreshState()
  }
  field.addEventListener('pointerup', event => { if (!(event.target as HTMLElement).closest('button') && game.phase !== 'over') focusInput() })
  pauseButton.addEventListener('pointerdown', e => e.preventDefault())
  pauseButton.addEventListener('click', () => { if (paused) focusInput(); else { paused = true; refreshState() } })
  function reset() {
    game.reset(); typing.reset(deck.next()); lastValid = ''; composing = false; paused = false; previouslyOver = false; hitStarted = 0
    input.value = ''; input.readOnly = false; clearError(); root.classList.remove('is-game-over')
    query('.type-over').hidden = true
    refreshPrompt(); refreshState(); focusInput(); announce(`새 게임. 제시 단어 ${typing.target}`)
  }
  restartButton.addEventListener('click', reset); query('.type-reset').addEventListener('click', reset)
  function finishGame(now: number) {
    if (previouslyOver) return
    previouslyOver = true; hitStarted = now; root.classList.add('is-game-over'); input.readOnly = true; input.blur(); paused = false
    query('.type-final-count').textContent = String(game.words); query('.type-final-time').textContent = timeLabel(game.elapsed)
    query('.type-over').hidden = false; refreshState()
    if (matchMedia('(pointer: fine)').matches) restartButton.focus({ preventScroll: true })
    announce(`게임 종료. ${game.words}개 단어를 입력했습니다. 다시 시작할 수 있습니다.`)
  }
  function resize() {
    if (!active || !field.clientWidth || !field.clientHeight) return
    width = field.clientWidth; height = field.clientHeight
    const ratio = Math.min(devicePixelRatio || 1, 2)
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    scale = Math.min(height / TYPE_WORLD.height, width / 420)
    game.resize(width / scale)
    field.style.setProperty('--type-floor-y', `${TYPE_WORLD.floor * scale}px`)
    field.style.setProperty('--type-scale', String(scale))
    paint(performance.now())
  }
  function paint(now: number) {
    ctx.clearRect(0, 0, width, height)
    ctx.save(); ctx.scale(scale, scale)
    for (const body of game.bodies) {
      const fading = Math.min(1, (TYPE_WORLD.letterLifetime - body.age) * 1.8, body.landedAt === undefined ? 1 : (body.landedAt + 1.25 - game.elapsed) * 3)
      ctx.save(); ctx.translate(body.x, body.y); ctx.rotate(body.angle)
      ctx.globalAlpha = Math.max(0, fading)
      const fontSize = body.radius * 2.14
      ctx.font = `800 ${fontSize}px 'Noto Sans KR', sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillStyle = PALETTE[body.color]!; ctx.shadowColor = '#4a446b16'; ctx.shadowBlur = 1.5; ctx.shadowOffsetY = 2
      ctx.fillText(body.jamo, 0, 0)
      ctx.restore()
    }
    if (game.phase === 'over' && game.hit && !reducedMotion.matches) {
      const time = (now - hitStarted) / 1000
      if (time < .75) {
        ctx.save(); ctx.translate(game.hit.x, game.hit.y); ctx.globalAlpha = Math.max(0, 1 - time / .75)
        ctx.strokeStyle = '#b492a5'; ctx.lineWidth = 2
        for (let i = 0; i < 8; i++) { const angle = i / 8 * Math.PI * 2, r = 25 + time * 55; ctx.beginPath(); ctx.moveTo(Math.cos(angle) * r, Math.sin(angle) * r); ctx.lineTo(Math.cos(angle) * (r + 7), Math.sin(angle) * (r + 7)); ctx.stroke() }
        ctx.restore()
      }
    }
    ctx.restore()
    const walking = Math.abs(game.actorVelocity) > 12 && !paused && game.phase !== 'over'
    actor.style.width = `${88 * scale}px`; actor.style.height = `${144 * scale}px`
    actor.style.left = `${game.actorX * scale}px`; actor.style.top = `${(TYPE_WORLD.floor - 144) * scale}px`
    actor.classList.toggle('is-walking', walking); actor.classList.toggle('is-hit', game.phase === 'over')
    const sway = walking && !reducedMotion.matches ? Math.sin(now / 75) * 2.8 : 0
    actor.style.setProperty('--osu-step', `${sway}deg`)
    actor.style.setProperty('--osu-bob', `${walking && !reducedMotion.matches ? Math.abs(Math.sin(now / 75)) * -2 : 0}px`)
    head.style.transform = `translate(0px, -2px) rotate(${game.lookX * 7}deg)`
    pupils.style.transform = `translate(${game.lookX * 3}px, -1.2px)`
  }
  function frame(now: number) {
    frameId = 0
    if (!active || document.hidden) return
    const dt = Math.min(.05, (now - lastTime) / 1000); lastTime = now
    if (!paused) game.tick(dt)
    if (game.phase === 'over') finishGame(now)
    paint(now)
    root.dataset.letterCount = String(game.bodies.length)
    query('.type-time').textContent = timeLabel(game.elapsed)
    frameId = requestAnimationFrame(frame)
  }
  function pauseForVisibility() {
    if (!active) return
    if (game.phase === 'playing') { paused = true; refreshState() }
  }
  addEventListener('blur', pauseForVisibility)
  document.addEventListener('visibilitychange', () => {
    if (!active) return
    cancelAnimationFrame(frameId); frameId = 0
    if (document.hidden) pauseForVisibility()
    else { lastTime = performance.now(); frameId = requestAnimationFrame(frame) }
  })
  new ResizeObserver(resize).observe(field)
  refreshPrompt(); refreshState()
  return {
    activate() {
      active = true; resize(); lastTime = performance.now(); cancelAnimationFrame(frameId)
      if (!document.hidden) frameId = requestAnimationFrame(frame)
      if (game.phase !== 'over' && matchMedia('(pointer: fine)').matches) focusInput()
    },
    deactivate() { active = false; cancelAnimationFrame(frameId); frameId = 0; if (game.phase === 'playing') paused = true; input.blur(); refreshState() },
  }
}
