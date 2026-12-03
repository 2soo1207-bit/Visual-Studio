import './claw/style.css'
import type { ClawGame, Prize } from './claw/model.ts'
import type { ClawRenderer, PrizeRenderer } from './claw/renderer.ts'

const names = ['양', '토끼', '펭귄', '스패니얼', '늑대', '돼지', '리트리버', '판다', '보더콜리', '고양이', '코끼리', '오리']
const colors = ['#ede6d0', '#cdb589', '#333938', '#a37552', '#969792', '#e6a8b1', '#d6b77d', '#d9dcd3', '#46504b', '#d7974d', '#a7aaa5', '#f0df81']
const STORAGE = 'plush-club-prizes-v1'
function readPrizes(): Prize[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE) ?? '[]')
    return Array.isArray(saved) ? saved.filter(p => p && Number.isInteger(p.species) && p.species >= 0 && p.species < 12 && typeof p.id === 'string' && typeof p.date === 'number').slice(-500) : []
  } catch { return [] }
}
export function createClawRoom(root: HTMLElement) {
  root.innerHTML = `
    <header class="claw-header">
      <div class="claw-wordmark">THE PLUSH CLUB<span>3D CLAW MACHINE</span></div>
      <button class="claw-prizes" type="button"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 8h16v13H4zM3 4h18v4H3zM12 4v17M12 4C8-2 3 3 8 4h8c5-1 0-6-4 0Z" stroke="currentColor" stroke-width="1.4"/></svg> Prizes <span class="claw-prize-count">0</span></button>
    </header>
    <div class="claw-side-note"><span>COLLECTION — 01</span><strong>Plush collection<br>No. 001 — 060</strong><span>12종의 봉제 인형 · 60마리</span></div>
    <div class="claw-stage"></div>
    <div class="claw-loading" role="status"><span class="claw-spinner"></span><span class="claw-load-text">인형을 준비하고 있습니다</span><button class="claw-retry" type="button" hidden>다시 불러오기</button></div>
    <div class="claw-status" role="status" aria-live="polite"><span class="claw-status-dot"></span><span class="claw-status-text">준비 중</span></div>
    <footer class="claw-footer">
      <div class="claw-view-tools"><button class="claw-front" type="button" aria-label="기계를 정면으로 돌리기">↺ <span>정면 보기</span></button><span class="claw-drag-hint">드래그하여 회전</span><span class="claw-attempt">PLAY <b>00</b></span></div>
      <div class="claw-controls" aria-label="집게 조작">
        <div class="claw-dpad">
          <button data-claw-key="ArrowUp" class="claw-up" type="button" aria-label="집게 뒤로">↑</button>
          <button data-claw-key="ArrowLeft" class="claw-left" type="button" aria-label="집게 왼쪽으로">←</button>
          <button data-claw-key="ArrowDown" class="claw-down" type="button" aria-label="집게 앞으로">↓</button>
          <button data-claw-key="ArrowRight" class="claw-right" type="button" aria-label="집게 오른쪽으로">→</button>
        </div>
        <button data-claw-key="Space" class="claw-space" type="button"><span>뽑기</span><small>SPACE</small></button>
      </div>
    </footer>
    <div class="claw-celebrate" hidden aria-live="polite"><div class="claw-celebrate-card"><span class="claw-celebrate-kicker">NEW FRIEND</span><div class="claw-win-stage"></div><strong class="claw-win-name"></strong></div></div>
    <dialog class="claw-gallery" aria-labelledby="claw-gallery-title">
      <div class="claw-gallery-head"><div><span>YOUR COLLECTION</span><h2 id="claw-gallery-title">Prizes</h2></div><button class="claw-gallery-close" type="button" aria-label="인형 컬렉션 닫기">×</button></div>
      <div class="claw-gallery-content"><div class="claw-prize-list" aria-label="뽑은 인형 목록"></div><div class="claw-gallery-detail"><div class="claw-gallery-stage"></div><strong class="claw-selected-name"></strong><span class="claw-gallery-hint">드래그하여 인형 회전</span></div></div>
      <p class="claw-empty">아직 뽑은 인형이 없습니다.</p>
    </dialog>
  `
  const $ = <T extends Element>(selector: string) => root.querySelector<T>(selector)!
  const stage = $<HTMLElement>('.claw-stage'), loading = $<HTMLElement>('.claw-loading')
  const gallery = $<HTMLDialogElement>('.claw-gallery'), celebrate = $<HTMLElement>('.claw-celebrate')
  const keys = new Set<string>(), keyButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-claw-key]')]
  let game: ClawGame | undefined, view: ClawRenderer | undefined, prizeView: PrizeRenderer | undefined, winView: PrizeRenderer | undefined
  let modules: typeof import('./claw/renderer.ts') | undefined
  let prizes = readPrizes(), active = false, initializing = false, raf = 0, lastFrame = 0, celebrationUntil = 0, lastPhase = ''
  let selectedPrize = '', restoreFocus: HTMLElement | null = null
  const count = () => { $<HTMLElement>('.claw-prize-count').textContent = String(prizes.length) }
  count()
  function clearKeys() { keys.clear(); keyButtons.forEach(b => b.classList.remove('is-pressed')) }
  function keyState(key: string, pressed: boolean) {
    if (pressed) keys.add(key); else keys.delete(key)
    keyButtons.find(b => b.dataset.clawKey === key)?.classList.toggle('is-pressed', pressed)
  }
  function start() { if (!game || gallery.open || document.hidden) return; if (game.start()) { clearKeys(); updateStatus() } }
  function updateStatus() {
    if (!game || game.phase === lastPhase) return
    lastPhase = game.phase; root.dataset.phase = game.phase
    const labels = { ready: '방향키로 이동 · SPACE로 뽑기', lowering: '집게 내려가는 중', closing: '인형 잡는 중', lifting: '집게 올라가는 중', travel: '출구로 이동 중', opening: '집게 펼치는 중', delivery: '인형 배출 중', returning: '다음 뽑기 준비 중' }
    $<HTMLElement>('.claw-status-text').textContent = labels[game.phase]
    $<HTMLElement>('.claw-status').classList.toggle('is-busy', game.phase !== 'ready')
    $<HTMLElement>('.claw-attempt b').textContent = String(game.attempts).padStart(2, '0')
    keyButtons.forEach(b => b.setAttribute('aria-disabled', String(game!.phase !== 'ready')))
  }
  function award(prize: Prize) {
    prizes.push(prize); prizes = prizes.slice(-500)
    try { localStorage.setItem(STORAGE, JSON.stringify(prizes)) } catch { /* Collection remains available in this session. */ }
    count(); root.dataset.won = String(prizes.length)
    if (!modules) return
    celebrate.hidden = false
    winView ??= new modules.PrizeRenderer($<HTMLElement>('.claw-win-stage'))
    winView.show(prize.species); $<HTMLElement>('.claw-win-name').textContent = names[prize.species]!
    celebrationUntil = performance.now() + 2000
  }
  function animate(now: number) {
    raf = 0
    if (!active || !game || !view || document.hidden) return
    const dt = Math.min((now - lastFrame) / 1000, .05); lastFrame = now
    if (!gallery.open) {
      game.move(Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft')), Number(keys.has('ArrowDown')) - Number(keys.has('ArrowUp')), dt)
      game.update(dt); view.render(); updateStatus()
      root.dataset.clawX = game.claw.x.toFixed(3); root.dataset.clawZ = game.claw.z.toFixed(3)
    } else prizeView?.render()
    if (!celebrate.hidden) {
      if (now >= celebrationUntil) celebrate.hidden = true
      else winView?.render()
    }
    raf = requestAnimationFrame(animate)
  }
  function resume() { if (active && game && !document.hidden && !raf) { lastFrame = performance.now(); raf = requestAnimationFrame(animate) } }
  async function initialize() {
    if (initializing || game) return
    initializing = true; loading.hidden = false; $<HTMLButtonElement>('.claw-retry').hidden = true
    try {
      const [model, graphics] = await Promise.all([import('./claw/model.ts'), import('./claw/renderer.ts')])
      await model.initPhysics(); modules = graphics
      const newGame = new model.ClawGame()
      // Settle in short batches so mobile browsers can paint loading progress.
      for (let i = 0; i < 6; i++) {
        newGame.settle(50)
        $<HTMLElement>('.claw-load-text').textContent = `인형 정리 중 ${Math.round((i + 1) / 6 * 100)}%`
        await new Promise<void>(resolve => setTimeout(resolve, 0))
      }
      newGame.settle(120)
      try { view = new graphics.ClawRenderer(stage, newGame) } catch (error) { newGame.dispose(); throw error }
      game = newGame; game.onPrize = award; root.dataset.toys = String(game.toys.length)
      loading.hidden = true; updateStatus(); view.render()
      if (gallery.open && prizes.length) showPrize(prizes.at(-1)!)
      if (active) { view.renderer.domElement.focus({ preventScroll: true }); resume() }
    } catch (error) {
      console.error('Claw machine initialization failed', error)
      $<HTMLElement>('.claw-load-text').textContent = '3D 화면을 불러오지 못했습니다. WebGL 지원을 확인해 주세요.'
      $<HTMLButtonElement>('.claw-retry').hidden = false
    } finally { initializing = false }
  }
  function showPrize(prize: Prize) {
    if (!modules) return
    selectedPrize = prize.id
    prizeView ??= new modules.PrizeRenderer($<HTMLElement>('.claw-gallery-stage'))
    prizeView.show(prize.species); $<HTMLElement>('.claw-selected-name').textContent = names[prize.species]!
    root.querySelectorAll<HTMLButtonElement>('.claw-prize-item').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.prizeId === selectedPrize)))
  }
  function openGallery() {
    clearKeys(); celebrate.hidden = true; restoreFocus = document.activeElement as HTMLElement
    const list = $<HTMLElement>('.claw-prize-list'); list.replaceChildren()
    $<HTMLElement>('.claw-empty').hidden = prizes.length > 0
    $<HTMLElement>('.claw-gallery-content').hidden = prizes.length === 0
    prizes.toReversed().forEach((prize, index) => {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'claw-prize-item'; button.dataset.prizeId = prize.id
      const color = document.createElement('span'); color.className = 'claw-swatch'; color.style.background = colors[prize.species]!
      const name = document.createElement('span'); name.textContent = names[prize.species]!
      const number = document.createElement('small'); number.textContent = String(prizes.length - index).padStart(2, '0')
      button.append(color, name, number); button.addEventListener('click', () => showPrize(prize)); list.append(button)
    })
    gallery.showModal()
    if (prizes.length) showPrize(prizes.find(p => p.id === selectedPrize) ?? prizes.at(-1)!)
  }
  function closeGallery() { gallery.close(); clearKeys(); restoreFocus?.focus({ preventScroll: true }); lastFrame = performance.now() }
  $<HTMLButtonElement>('.claw-prizes').addEventListener('click', openGallery)
  $<HTMLButtonElement>('.claw-gallery-close').addEventListener('click', closeGallery)
  gallery.addEventListener('cancel', () => { clearKeys(); lastFrame = performance.now() })
  gallery.addEventListener('click', e => { if (e.target === gallery) { const r = gallery.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeGallery() } })
  $<HTMLButtonElement>('.claw-front').addEventListener('click', () => { view?.front(); view?.renderer.domElement.focus({ preventScroll: true }) })
  $<HTMLButtonElement>('.claw-retry').addEventListener('click', () => void initialize())
  for (const button of keyButtons) {
    const key = button.dataset.clawKey!
    button.addEventListener('pointerdown', event => {
      if (!active || gallery.open || event.button !== 0) return
      event.preventDefault(); button.setPointerCapture(event.pointerId)
      if (key === 'Space') start(); keyState(key, true)
    })
    const release = () => keyState(key, false)
    button.addEventListener('pointerup', release); button.addEventListener('pointercancel', release); button.addEventListener('lostpointercapture', release)
    button.addEventListener('click', event => { if (event.detail === 0) { if (key === 'Space') start(); else game?.move(key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : 0, key === 'ArrowUp' ? -1 : key === 'ArrowDown' ? 1 : 0, .14) } })
  }
  addEventListener('keydown', event => {
    if (!active || gallery.open || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) return
    const target = event.target as HTMLElement
    if (target.closest('.scene-tabs') || target.matches('input, textarea, select') || (event.code === 'Space' && target.closest('button'))) return
    event.preventDefault()
    if (event.code === 'Space' && !event.repeat) start()
    keyState(event.code, true)
  })
  addEventListener('keyup', event => { if (active) keyState(event.code, false) })
  addEventListener('blur', clearKeys)
  document.addEventListener('visibilitychange', () => { clearKeys(); if (document.hidden) { cancelAnimationFrame(raf); raf = 0 } else resume() })
  return {
    activate() { active = true; if (game) { view?.resize(); view?.renderer.domElement.focus({ preventScroll: true }); resume() } else void initialize() },
    deactivate() { active = false; clearKeys(); cancelAnimationFrame(raf); raf = 0; celebrate.hidden = true; if (gallery.open) gallery.close() },
  }
}
