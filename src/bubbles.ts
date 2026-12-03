import { PopAudio } from './pop-audio.ts'

type Position = { x: number; y: number }
type Stroke = { last: Position; touched: Set<HTMLButtonElement> }

export function createBubbleRoom(root: HTMLElement) {
  root.innerHTML = `
    <div class="bubble-field" role="group" aria-label="뽁뽁이. 클릭하거나 터치하고, 누른 채로 쓸어서 터뜨려 보세요."></div>
    <header class="bubble-header">
      <div class="bubble-brand"><span aria-hidden="true">◌</span> BUBBLE ROOM</div>
      <div class="bubble-actions"><button id="bubble-sound" type="button" aria-pressed="true" aria-label="뽁뽁이 소리 켜짐. 누르면 음소거"><svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M3 8v4h3l4 3V5L6 8H3Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path class="sound-waves" d="M13 7c2 1.6 2 4.4 0 6m2-8c3.7 2.6 3.7 7.4 0 10" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg><span>소리 켜짐</span></button><button id="bubble-reset" type="button"><span aria-hidden="true">↺</span> 새 뽁뽁이</button></div>
    </header>
    <h1 class="sr-only">뽁뽁이</h1>
    <div class="bubble-hint"><span aria-hidden="true">☝</span> 하나씩 누르거나, 쭉 쓸어보세요.<i></i><span class="refill-hint">잠시 후 다시 부풀어요</span></div>
    <footer class="bubble-footer"><span class="bubble-count">터뜨림 <strong id="bubble-count">0</strong>회</span></footer>
    <p class="sr-only" id="bubble-status" role="status" aria-live="polite"></p>
  `

  const field = root.querySelector<HTMLDivElement>('.bubble-field')!
  const count = root.querySelector<HTMLElement>('#bubble-count')!
  const status = root.querySelector<HTMLElement>('#bubble-status')!
  const soundButton = root.querySelector<HTMLButtonElement>('#bubble-sound')!
  const audio = new PopAudio()
  const pointers = new Map<number, Stroke>()
  const recovering = new Map<HTMLButtonElement, number>()
  let total = 0
  let columns = 0
  let rows = 0
  let pitch = 86
  let focusedIndex = 0
  let buttons: HTMLButtonElement[] = []

  function label(button: HTMLButtonElement, popped: boolean) {
    button.setAttribute('aria-label', `${Number(button.dataset.row) + 1}행 ${Number(button.dataset.column) + 1}열 뽁뽁이${popped ? ', 다시 부푸는 중' : ', 터뜨리기'}`)
    button.setAttribute('aria-disabled', String(popped))
  }

  function focusBubble(index: number, focus = true) {
    if (buttons[focusedIndex]) buttons[focusedIndex]!.tabIndex = -1
    focusedIndex = Math.max(0, Math.min(index, buttons.length - 1))
    const button = buttons[focusedIndex]
    if (button) { button.tabIndex = 0; if (focus) button.focus({ preventScroll: true }) }
  }

  function cancelPointers() {
    for (const id of pointers.keys()) if (field.hasPointerCapture(id)) field.releasePointerCapture(id)
    pointers.clear()
  }

  function restore() {
    for (const [button, timer] of recovering) {
      clearTimeout(timer)
      button.classList.remove('is-popped')
      label(button, false)
    }
    recovering.clear()
  }

  function layout() {
    if (root.hidden) return
    const nextPitch = innerWidth < 700 ? 64 : 86
    const nextColumns = Math.ceil(innerWidth / nextPitch) + 1
    const nextRows = Math.ceil(innerHeight / nextPitch) + 1
    if (nextColumns === columns && nextRows === rows && pitch === nextPitch) return
    cancelPointers()
    restore()
    pitch = nextPitch
    columns = nextColumns
    rows = nextRows
    field.style.setProperty('--bubble-pitch', `${pitch}px`)
    field.style.setProperty('--bubble-columns', String(columns))
    const fragment = document.createDocumentFragment()
    buttons = []
    for (let row = 0; row < rows; row++) {
      const line = document.createElement('div')
      line.className = 'bubble-row'
      for (let column = 0; column < columns; column++) {
        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'bubble'
        button.dataset.row = String(row)
        button.dataset.column = String(column)
        button.dataset.index = String(buttons.length)
        button.tabIndex = -1
        button.style.setProperty('--bubble-hue', String(188 + Math.sin(row * 0.7 + column * 0.35) * 24))
        button.innerHTML = '<span class="bubble-seal" aria-hidden="true"></span><span class="bubble-crease" aria-hidden="true"></span><span class="bubble-dome" aria-hidden="true"></span><span class="bubble-pop-ring" aria-hidden="true"></span>'
        label(button, false)
        buttons.push(button)
        line.append(button)
      }
      fragment.append(line)
    }
    field.replaceChildren(fragment)
    focusBubble(columns * Math.min(3, rows - 1) + Math.min(2, columns - 1), false)
  }

  function pop(button: HTMLButtonElement) {
    if (recovering.has(button)) return
    const duration = 4400 + Math.random() * 1600
    button.style.setProperty('--refill-time', `${duration}ms`)
    button.classList.add('is-popped')
    label(button, true)
    recovering.set(button, window.setTimeout(() => {
      button.classList.remove('is-popped')
      label(button, false)
      recovering.delete(button)
    }, duration))
    count.textContent = String(++total)
    audio.play()
  }

  function hit(point: Position, stroke: Stroke) {
    const target = document.elementFromPoint(point.x, point.y)?.closest<HTMLButtonElement>('.bubble')
    if (!target || !field.contains(target) || stroke.touched.has(target)) return
    stroke.touched.add(target)
    pop(target)
  }

  function sweep(point: Position, stroke: Stroke) {
    const distance = Math.hypot(point.x - stroke.last.x, point.y - stroke.last.y)
    const steps = Math.max(1, Math.ceil(distance / (pitch * 0.22)))
    for (let i = 1; i <= steps; i++) {
      hit({ x: stroke.last.x + (point.x - stroke.last.x) * i / steps, y: stroke.last.y + (point.y - stroke.last.y) * i / steps }, stroke)
    }
    stroke.last = point
  }

  field.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return
    event.preventDefault()
    audio.unlock()
    const point = { x: event.clientX, y: event.clientY }
    const stroke: Stroke = { last: point, touched: new Set() }
    pointers.set(event.pointerId, stroke)
    field.setPointerCapture(event.pointerId)
    const target = (event.target as Element).closest<HTMLButtonElement>('.bubble')
    if (target) focusBubble(Number(target.dataset.index))
    hit(point, stroke)
  })
  field.addEventListener('pointermove', (event) => {
    const stroke = pointers.get(event.pointerId)
    if (!stroke) return
    const coalesced = event.getCoalescedEvents?.() ?? []
    for (const point of coalesced.length ? coalesced : [event]) sweep({ x: point.clientX, y: point.clientY }, stroke)
  })
  const finish = (event: PointerEvent) => {
    const stroke = pointers.get(event.pointerId)
    if (!stroke) return
    if (event.type === 'pointerup') sweep({ x: event.clientX, y: event.clientY }, stroke)
    pointers.delete(event.pointerId)
    if (field.hasPointerCapture(event.pointerId)) field.releasePointerCapture(event.pointerId)
    status.textContent = `${total}개의 뽁뽁이를 터뜨렸습니다. 잠시 후 다시 부풀어 오릅니다.`
  }
  field.addEventListener('pointerup', finish)
  field.addEventListener('pointercancel', finish)
  field.addEventListener('lostpointercapture', finish)
  field.addEventListener('contextmenu', (event) => event.preventDefault())
  field.addEventListener('keydown', (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>('.bubble')
    if (!button) return
    const index = Number(button.dataset.index)
    const moves: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: -columns, ArrowDown: columns }
    if (event.key in moves) { event.preventDefault(); focusBubble(index + moves[event.key]!) }
    if (event.code === 'Space' || event.code === 'Enter') {
      event.preventDefault()
      if (!event.repeat) { pop(button); status.textContent = `${total}번째 뽁뽁이가 터졌습니다.` }
    }
  })
  // Native clicks support keyboard/assistive technologies; pointer pops are already handled above.
  field.addEventListener('click', (event) => {
    if (event.detail !== 0) return
    const button = (event.target as Element).closest<HTMLButtonElement>('.bubble')
    if (button) pop(button)
  })
  soundButton.addEventListener('click', () => {
    audio.setMuted(!audio.muted)
    soundButton.setAttribute('aria-pressed', String(!audio.muted))
    soundButton.setAttribute('aria-label', audio.muted ? '뽁뽁이 소리 꺼짐. 누르면 소리 켜기' : '뽁뽁이 소리 켜짐. 누르면 음소거')
    soundButton.querySelector('span')!.textContent = audio.muted ? '소리 꺼짐' : '소리 켜짐'
  })
  root.querySelector('#bubble-reset')!.addEventListener('click', () => {
    cancelPointers()
    restore()
    total = 0
    count.textContent = '0'
    status.textContent = '새 뽁뽁이를 준비했습니다.'
  })
  addEventListener('resize', layout)
  addEventListener('blur', cancelPointers)
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelPointers() })
  return { activate: layout, deactivate: cancelPointers }
}
