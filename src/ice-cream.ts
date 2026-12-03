import { ICE_DIFFICULTY, ICE_WORLD, SoftServeGame } from './soft-serve-model.ts'
import type { CreamRenderer } from './cream-renderer.ts'
import { ICE_FLAVORS, type IceFlavor } from './ice-flavors.ts'

export function createIceCreamRoom(root: HTMLElement) {
  root.innerHTML = `
    <header class="ice-header"><h1><svg viewBox="0 0 28 32" fill="none" aria-hidden="true"><path d="m8 19 6 11 6-11" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M7 18c-3-2-1-6 2-6-3-3 1-6 4-5-1-3 2-5 3-5-1 5 6 5 4 10 4 1 5 5 1 6H7Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>아이스크림 쌓기<span class="ice-difficulty">${ICE_DIFFICULTY.label}</span></h1><button id="ice-reset" type="button"><span aria-hidden="true">↺</span> 다시 시작</button></header>
    <div class="ice-hud"><div class="ice-score"><span>현재 높이</span><strong><span id="ice-height">0.0</span><small>cm</small></strong></div><div class="ice-score ice-best"><span>최고 기록</span><strong><span id="ice-best">0.0</span><small>cm</small></strong></div></div>
    <aside class="ice-flavors" aria-label="아이스크림 맛 선택"><h2>맛 선택</h2><div role="group" aria-label="맛">${Object.entries(ICE_FLAVORS).map(([id, flavor], index) => `<button type="button" data-flavor="${id}" aria-pressed="${id === 'vanilla'}" aria-keyshortcuts="${index + 1}" aria-label="${flavor.label} 맛, 단축키 ${index + 1}" title="${flavor.label} (${index + 1})" style="--flavor-color:${flavor.color}"><i aria-hidden="true"></i><span>${flavor.label}</span><kbd aria-hidden="true">${index + 1}</kbd></button>`).join('')}</div></aside>
    <div id="ice-board" class="ice-board">
      <canvas id="ice-canvas" aria-hidden="true"></canvas>
      <button id="ice-cone" class="ice-cone-control" type="button" aria-label="아이스크림 콘. 마우스를 움직이거나 터치로 드래그하면 자유롭게 이동합니다. 누르고 있는 동안 크림이 나옵니다. 키보드는 방향키로 이동하고 스페이스로 배출하세요."><span class="sr-only">자유롭게 이동하며 크림 받기</span></button>
      <div class="ice-result" id="ice-result" hidden><span class="ice-result-icon" aria-hidden="true">✧</span><h2 id="ice-result-title"></h2><p id="ice-result-detail"></p><button id="ice-retry" type="button">다시 시작</button></div>
    </div>
    <div class="ice-bottom"><div class="ice-balance"><span>균형</span><div class="ice-balance-track"><i id="ice-balance-fill"></i></div><span id="ice-balance-label">안정적</span></div><p id="ice-hint">마우스로 콘을 이동하고, 꾹 눌러 크림을 받으세요.</p><span class="ice-key-hint">이동: 마우스·터치·방향키 · 배출: 꾹 누르기/스페이스 · 목표 70cm</span></div>
    <p id="ice-status" class="sr-only" role="status" aria-live="polite"></p>
  `
  const board = root.querySelector<HTMLDivElement>('#ice-board')!
  const canvas = root.querySelector<HTMLCanvasElement>('#ice-canvas')!
  const ctx = canvas.getContext('2d')!
  const cone = root.querySelector<HTMLButtonElement>('#ice-cone')!
  const heightLabel = root.querySelector<HTMLElement>('#ice-height')!
  const bestLabel = root.querySelector<HTMLElement>('#ice-best')!
  const balanceFill = root.querySelector<HTMLElement>('#ice-balance-fill')!
  const balanceLabel = root.querySelector<HTMLElement>('#ice-balance-label')!
  const hint = root.querySelector<HTMLElement>('#ice-hint')!
  const result = root.querySelector<HTMLElement>('#ice-result')!
  const status = root.querySelector<HTMLElement>('#ice-status')!
  const game = new SoftServeGame()
  const keys = new Set<string>()
  let best = 0
  try { const stored = Number(localStorage.getItem('soft-serve-best-free')); if (Number.isFinite(stored)) best = Math.max(0, stored) } catch { /* Storage is optional. */ }
  let active = false, frameId = 0, lastFrame = 0
  let scale = 1, offsetX = 0, offsetY = 0, boardWidth = 0, boardHeight = 0
  let pointer: number | null = null, dragOffset = 0, dragOffsetY = 70
  let announcedPhase = game.phase
  let creamRenderer: CreamRenderer | null = null
  let rendererLoading: Promise<void> | null = null

  function prepareCreamRenderer() {
    rendererLoading ??= import('./cream-renderer.ts').then(({ CreamRenderer }) => {
      creamRenderer = new CreamRenderer()
      creamRenderer.mount(board)
      creamRenderer.resize(scale * Math.min(devicePixelRatio || 1, 2), scale, offsetX, offsetY, boardWidth / scale)
      if (active && !root.hidden) render()
    })
  }

  function saveBest() { try { localStorage.setItem('soft-serve-best-free', String(best)) } catch { /* Keep the in-memory record. */ } }

  function release() {
    game.release()
    keys.clear()
    const captured = pointer
    pointer = null
    if (captured !== null && board.hasPointerCapture(captured)) board.releasePointerCapture(captured)
    root.classList.remove('is-pouring')
    saveBest()
  }

  function resize() {
    if (root.hidden) return
    release()
    const rect = board.getBoundingClientRect()
    boardWidth = rect.width
    boardHeight = rect.height
    scale = Math.min(boardWidth / ICE_WORLD.width, boardHeight / ICE_WORLD.height)
    offsetX = (boardWidth - ICE_WORLD.width * scale) / 2
    offsetY = (boardHeight - ICE_WORLD.height * scale) / 2
    game.setBounds(-offsetX / scale + 57, (boardWidth - offsetX) / scale - 57)
    const ratio = Math.min(devicePixelRatio || 1, 2)
    canvas.width = Math.round(boardWidth * ratio)
    canvas.height = Math.round(boardHeight * ratio)
    canvas.style.width = `${boardWidth}px`
    canvas.style.height = `${boardHeight}px`
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    creamRenderer?.resize(scale * ratio, scale, offsetX, offsetY, boardWidth / scale)
    render()
  }

  function drawCone() {
    const { coneX: x } = game
    const y = game.coneY
    ctx.save()
    ctx.translate(x, y)
    ctx.fillStyle = '#977a5a12'; ctx.beginPath(); ctx.ellipse(0, 151, 64, 9, 0, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.moveTo(-51, 0); ctx.quadraticCurveTo(0, 17, 51, 0); ctx.lineTo(0, 137); ctx.closePath()
    const waffle = ctx.createLinearGradient(-51, 0, 51, 20)
    waffle.addColorStop(0, '#e9bd7e'); waffle.addColorStop(0.32, '#d6a064'); waffle.addColorStop(0.7, '#bd8448'); waffle.addColorStop(1, '#a96f36')
    ctx.fillStyle = waffle; ctx.fill(); ctx.save(); ctx.clip()
    for (let i = -170; i < 180; i += 13) {
      ctx.strokeStyle = '#8b572d66'; ctx.lineWidth = 2
      ctx.beginPath(); ctx.moveTo(i, -10); ctx.lineTo(i + 145, 145); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(i, -10); ctx.lineTo(i - 145, 145); ctx.stroke()
      ctx.strokeStyle = '#f6d59a99'; ctx.lineWidth = 1
      ctx.beginPath(); ctx.moveTo(i + 2, -10); ctx.lineTo(i + 147, 145); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(i - 2, -10); ctx.lineTo(i - 147, 145); ctx.stroke()
    }
    ctx.restore()
    ctx.fillStyle = '#c28d50'; ctx.beginPath(); ctx.ellipse(0, 1, 52, 13, 0, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#a87640'; ctx.beginPath(); ctx.ellipse(0, 0, 45, 8, 0, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#f4d49a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(0, 0, 51, 12, 0, 0, Math.PI * 2); ctx.stroke()
    ctx.restore()
  }

  function drawCream() {
    if (!game.knots.length) return
    ctx.save()
    ctx.translate(game.phase === 'fallen' ? game.fallOriginX : game.coneX, game.phase === 'fallen' ? game.fallOriginY : game.coneY)
    if (game.phase === 'fallen') { ctx.translate(game.fallTime * 85 * game.fallDirection, game.fallTime ** 2 * 190); ctx.rotate(game.fallTime * 1.1 * game.fallDirection) }
    const knots = game.knots
    // Overlapping fluted ribbons retain the actual shape made by moving the cone.
    for (let i = 0; i < knots.length; i++) {
      const knot = knots[i]!
      const x = knot.x + game.lean * (knot.height / Math.max(game.height, 1)) ** 1.5
      const y = -knot.height
      const cream = ctx.createLinearGradient(0, y - 7, 0, y + 8)
      const flavor = ICE_FLAVORS[knot.flavor]
      cream.addColorStop(0, flavor.highlight); cream.addColorStop(0.5, flavor.color); cream.addColorStop(1, flavor.shadow)
      ctx.fillStyle = cream
      ctx.beginPath(); ctx.ellipse(x, y, 14, 7.4, -0.08, 0, Math.PI * 2); ctx.fill()
      if (i % 2 === 0) {
        ctx.strokeStyle = flavor.highlight; ctx.lineWidth = 1.1
        ctx.beginPath(); ctx.ellipse(x - 1, y - 1.5, 11, 3.5, -0.1, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke()
      }
    }
    ctx.restore()
  }

  function drawStream() {
    if (!game.drops.length) return
    const x = ICE_WORLD.nozzleX
    const sorted = [...game.drops].sort((a, b) => a.y - b.y)
    const groups: { start: number; end: number; flavor: IceFlavor }[] = []
    for (const drop of sorted) {
      const last = groups[groups.length - 1]
      if (last && drop.y - last.end < 35 && last.flavor === drop.flavor) last.end = drop.y
      else groups.push({ start: drop.y, end: drop.y + 1, flavor: drop.flavor })
    }
    if (game.pouring && groups[0] && groups[0].start < ICE_WORLD.nozzleY + 35) groups[0].start = ICE_WORLD.nozzleY
    ctx.lineCap = 'round'
    for (const line of groups) {
      const flavor = ICE_FLAVORS[line.flavor]
      for (const [shift, size, color] of [[0, 21, flavor.shadow], [0, 18, flavor.color], [-4.5, 3, flavor.highlight], [4.5, 2, flavor.shadow]] as const) {
        ctx.strokeStyle = color; ctx.lineWidth = size
        ctx.beginPath(); ctx.moveTo(x + shift, line.start); ctx.lineTo(x + shift, line.end); ctx.stroke()
      }
    }
  }

  function drawNozzle() {
    const x = ICE_WORLD.nozzleX
    ctx.save()
    const pipe = ctx.createLinearGradient(x - 15, 0, x + 15, 0)
    pipe.addColorStop(0, '#5f7a73'); pipe.addColorStop(0.4, '#9bb1a4'); pipe.addColorStop(1, '#607c73')
    ctx.fillStyle = pipe; ctx.fillRect(x - 12, -20, 24, 95)
    const nozzle = ctx.createLinearGradient(x - 25, 0, x + 25, 0)
    nozzle.addColorStop(0, '#6c8c80'); nozzle.addColorStop(0.35, '#a4b9aa'); nozzle.addColorStop(1, '#5f7c70')
    ctx.fillStyle = nozzle; ctx.beginPath(); ctx.roundRect(x - 22, 67, 44, 35, [5, 5, 10, 10]); ctx.fill()
    ctx.fillStyle = '#89a294'; ctx.beginPath(); ctx.ellipse(x, 69, 25, 9, 0, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#c0cfc15c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, 69, 19, 5.5, 0, 0, Math.PI * 2); ctx.stroke()
    ctx.fillStyle = '#476257'; ctx.beginPath(); ctx.ellipse(x, 101, 14, 4.5, 0, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = game.pouring ? ICE_FLAVORS[game.flavor].color : '#9db19f'; ctx.beginPath(); ctx.arc(x + 16, 83, 2.5, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
  }

  function sync() {
    const cm = game.height / 5
    best = Math.max(best, cm)
    heightLabel.textContent = cm.toFixed(1)
    bestLabel.textContent = best.toFixed(1)
    const warning = game.risk > ICE_DIFFICULTY.collapseThreshold * 0.7
    balanceFill.style.width = `${Math.max(4, Math.min(100, game.risk / ICE_DIFFICULTY.collapseThreshold * 100))}%`
    root.dataset.balance = warning ? 'warning' : 'stable'
    root.dataset.phase = game.phase
    balanceLabel.textContent = Math.abs(game.massOffset) > 12 ? (game.massOffset > 0 ? '오른쪽 쏠림' : '왼쪽 쏠림') : warning ? '흔들림' : '안정적'
    const done = game.phase === 'won' || game.phase === 'fallen'
    result.hidden = !done || (game.phase === 'fallen' && game.fallTime < 0.35)
    hint.textContent = done ? '다시 시작 버튼으로 새 콘을 준비하세요.' : warning ? '한쪽으로 쏠리면 크림 전체가 무너집니다.' : game.pouring ? '상하좌우로 움직이며 골고루 받으세요.' : '마우스로 콘을 이동하고, 꾹 눌러 크림을 받으세요.'
    root.classList.toggle('is-pouring', game.pouring)
    if (announcedPhase !== game.phase) {
      announcedPhase = game.phase
      if (done) {
        release()
        root.querySelector('#ice-result-title')!.textContent = game.phase === 'won' ? '70cm 완성!' : game.fallReason === 'overhang' ? '한쪽으로 쏠려 무너졌어요' : '아이스크림이 무너졌어요'
        root.querySelector('#ice-result-detail')!.textContent = `높이 ${cm.toFixed(1)}cm · 최고 ${best.toFixed(1)}cm`
        status.textContent = `${game.phase === 'won' ? '목표 달성.' : '게임 종료.'} 높이 ${cm.toFixed(1)}센티미터.`
      }
    }
  }

  function render() {
    ctx.clearRect(0, 0, boardWidth, boardHeight)
    ctx.save(); ctx.translate(offsetX, offsetY); ctx.scale(scale, scale)
    // A quiet ruler gives a fixed height reference while the cone slides horizontally.
    ctx.strokeStyle = '#b8b09e52'; ctx.lineWidth = 0.8
    for (let h = 0; h <= 350; h += 25) {
      const y = game.coneY - h
      ctx.beginPath(); ctx.moveTo(107, y); ctx.lineTo(h % 50 === 0 ? 118 : 113, y); ctx.stroke()
      if (h % 50 === 0) { ctx.font = '9px system-ui'; ctx.textAlign = 'right'; ctx.fillStyle = '#aaa28e'; ctx.fillText(String(h / 5), 100, y + 3) }
    }
    if (game.missed) { ctx.save(); ctx.globalAlpha = 0.5; ctx.fillStyle = ICE_FLAVORS[game.missedFlavor].color; ctx.beginPath(); ctx.ellipse(ICE_WORLD.nozzleX, 687, Math.min(38, 10 + game.missed), 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore() }
    drawCone()
    if (creamRenderer) creamRenderer.draw(ctx, game)
    else { drawStream(); drawCream() }
    drawNozzle()
    ctx.restore()
    const buttonWidth = Math.max(66, 115 * scale), buttonHeight = Math.max(75, 143 * scale)
    cone.style.width = `${buttonWidth}px`; cone.style.height = `${buttonHeight}px`
    cone.style.left = `${offsetX + game.coneX * scale - buttonWidth / 2}px`
    cone.style.top = `${offsetY + game.coneY * scale - 9 * scale}px`
    cone.setAttribute('aria-disabled', String(game.phase === 'won' || game.phase === 'fallen'))
    sync()
  }

  function frame(now: number) {
    frameId = 0
    if (!active || root.hidden || document.hidden) return
    const dt = Math.min((now - lastFrame) / 1000, 0.04)
    lastFrame = now
    if (keys.has('ArrowLeft')) game.move(game.targetX - 170 * dt)
    if (keys.has('ArrowRight')) game.move(game.targetX + 170 * dt)
    if (keys.has('ArrowUp')) game.move(game.targetX, game.targetY - 150 * dt)
    if (keys.has('ArrowDown')) game.move(game.targetX, game.targetY + 150 * dt)
    game.tick(dt)
    render()
    frameId = requestAnimationFrame(frame)
  }

  function worldX(clientX: number) { return (clientX - board.getBoundingClientRect().left - offsetX) / scale }
  function worldY(clientY: number) { return (clientY - board.getBoundingClientRect().top - offsetY) / scale }
  board.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !event.isPrimary || pointer !== null || game.phase === 'won' || game.phase === 'fallen') return
    if ((event.target as Element).closest('.ice-result')) return
    event.preventDefault()
    cone.focus({ preventScroll: true })
    pointer = event.pointerId
    const grabbed = (event.target as Element).closest('#ice-cone')
    dragOffset = grabbed ? worldX(event.clientX) - game.coneX : 0
    dragOffsetY = grabbed ? worldY(event.clientY) - game.coneY : 70
    board.setPointerCapture(event.pointerId)
    game.move(worldX(event.clientX) - dragOffset, worldY(event.clientY) - dragOffsetY)
    game.begin()
  })
  board.addEventListener('pointermove', (event) => {
    if (!event.isPrimary) return
    if (pointer === event.pointerId) game.move(worldX(event.clientX) - dragOffset, worldY(event.clientY) - dragOffsetY)
    else if (pointer === null && (event.pointerType === 'mouse' || event.pointerType === 'pen')) game.move(worldX(event.clientX), worldY(event.clientY) - 70)
  })
  const finishPointer = (event: PointerEvent) => { if (event.pointerId === pointer) release() }
  board.addEventListener('pointerup', finishPointer)
  board.addEventListener('pointercancel', finishPointer)
  board.addEventListener('lostpointercapture', finishPointer)
  board.addEventListener('contextmenu', (event) => event.preventDefault())
  cone.addEventListener('keydown', (event) => {
    if (!['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.code)) return
    event.preventDefault()
    keys.add(event.code)
    if (event.code === 'Space') game.begin()
  })
  addEventListener('keyup', (event) => {
    if (!active) return
    keys.delete(event.code)
    if (event.code === 'Space') { game.release(); saveBest() }
  })
  cone.addEventListener('blur', release)
  const flavorButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-flavor]')]
  function selectFlavor(button: HTMLButtonElement) {
    game.flavor = button.dataset.flavor as IceFlavor
    for (const option of flavorButtons) option.setAttribute('aria-pressed', String(option === button))
    root.dataset.selectedFlavor = game.flavor
    status.textContent = `${ICE_FLAVORS[game.flavor].label} 맛을 선택했습니다. 새로 나오는 크림부터 적용됩니다.`
    if (active) render()
  }
  for (const [index, button] of flavorButtons.entries()) {
    button.addEventListener('click', () => selectFlavor(button))
    button.addEventListener('keydown', (event) => {
      if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return
      event.preventDefault()
      const next = flavorButtons[(index + (event.key === 'ArrowDown' ? 1 : flavorButtons.length - 1)) % flavorButtons.length]!
      selectFlavor(next); next.focus()
    })
  }
  addEventListener('keydown', (event) => {
    if (!active || root.hidden || document.hidden || event.repeat || event.isComposing || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return
    const target = event.target
    if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select, [contenteditable="true"]'))) return
    const digit = /^(?:Digit|Numpad)([1-4])$/.exec(event.code)?.[1] ?? (/^[1-4]$/.test(event.key) ? event.key : undefined)
    if (!digit) return
    const button = flavorButtons[Number(digit) - 1]
    if (!button) return
    event.preventDefault()
    // Keep focus, pointer capture, and held Space unchanged while choosing a flavor.
    selectFlavor(button)
  })
  function reset() { release(); game.reset(); announcedPhase = 'ready'; result.hidden = true; status.textContent = '새 게임을 시작합니다.'; render() }
  root.querySelector('#ice-reset')!.addEventListener('click', reset)
  root.querySelector('#ice-retry')!.addEventListener('click', () => { reset(); cone.focus({ preventScroll: true }) })
  function activate() { active = true; prepareCreamRenderer(); resize(); if (!frameId && !document.hidden) { lastFrame = performance.now(); frameId = requestAnimationFrame(frame) } }
  function deactivate() { active = false; release(); cancelAnimationFrame(frameId); frameId = 0 }
  addEventListener('resize', resize)
  addEventListener('blur', release)
  document.addEventListener('visibilitychange', () => { if (document.hidden) deactivate(); else if (!root.hidden) activate() })
  return { activate, deactivate }
}
