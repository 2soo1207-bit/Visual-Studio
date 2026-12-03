type Expression = {
  name: string
  width: number
  opening: number
  leftBrow: number
  rightBrow: number
  lift: number
}

const expressions: Expression[] = [
  { name: 'smile', width: 36, opening: 0, leftBrow: -2, rightBrow: 2, lift: 0 },
  { name: 'delight', width: 46, opening: 26, leftBrow: -4, rightBrow: 4, lift: -3 },
  { name: 'surprise', width: 23, opening: 28, leftBrow: -2, rightBrow: 2, lift: -10 },
  { name: 'grin', width: 53, opening: 18, leftBrow: -3, rightBrow: 3, lift: -2 },
  { name: 'curious', width: 25, opening: 7, leftBrow: -8, rightBrow: 4, lift: -3 },
]

export function createSmileRoom(root: HTMLElement) {
  root.innerHTML = `
    <header class="smile-header">
      <button id="smile-reset" type="button"><span aria-hidden="true">↺</span> 초기화</button>
    </header>
    <h1 class="sr-only">스마일 구</h1>
    <div class="sunny-sun" aria-hidden="true"></div>
    <svg class="sunny-rainbow" viewBox="0 0 700 420" fill="none" aria-hidden="true">
      <g stroke-width="15" stroke-linecap="round">
        <path d="M55 365 A295 295 0 0 1 645 365" stroke="#ff9eab"/>
        <path d="M71 365 A279 279 0 0 1 629 365" stroke="#ffc18e"/>
        <path d="M87 365 A263 263 0 0 1 613 365" stroke="#ffe59a"/>
        <path d="M103 365 A247 247 0 0 1 597 365" stroke="#a9dfb6"/>
        <path d="M119 365 A231 231 0 0 1 581 365" stroke="#8ccaf0"/>
        <path d="M135 365 A215 215 0 0 1 565 365" stroke="#b4b1e9"/>
        <path d="M151 365 A199 199 0 0 1 549 365" stroke="#d8b3e8"/>
      </g>
    </svg>
    <div class="sunny-clouds" aria-hidden="true">
      ${[1, 2, 3, 4, 5, 6].map((i) => `<div class="sky-cloud sky-cloud-${i}"><i></i><i></i><i></i><i></i><span></span></div>`).join('')}
    </div>
    <div class="smile-stage">
      <button class="smile-orb" id="smile-orb" type="button" aria-label="노란 구 모양 친구. 마우스나 터치를 따라 바라봅니다. 클릭하거나 Enter 또는 스페이스를 누르면 윙크합니다. 방향키로 시선을 움직일 수 있습니다.">
        <span class="orb-light" aria-hidden="true"></span>
        <svg class="smile-face" viewBox="0 0 400 400" fill="none" aria-hidden="true">
          <defs>
            <clipPath id="sunny-left-eye"><ellipse cx="144" cy="181" rx="35" ry="39"/></clipPath>
            <clipPath id="sunny-right-eye"><ellipse cx="256" cy="181" rx="35" ry="39"/></clipPath>
            <clipPath id="sunny-mouth-clip"><path id="sunny-mouth-mask"/></clipPath>
            <filter id="sunny-grain"><feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
            <radialGradient id="sunny-eye-white" cx=".36" cy=".3" r=".8"><stop stop-color="#fffefb"/><stop offset="1" stop-color="#fff2da"/></radialGradient>
            <radialGradient id="sunny-cheek"><stop stop-color="#f5978c" stop-opacity=".65"/><stop offset=".55" stop-color="#f59a8a" stop-opacity=".38"/><stop offset="1" stop-color="#f59a8a" stop-opacity="0"/></radialGradient>
          </defs>
          <rect width="400" height="400" filter="url(#sunny-grain)" opacity=".035" style="mix-blend-mode:soft-light"/>
          <g id="sunny-features">
            <ellipse class="sunny-cheek" cx="105" cy="229" rx="32" ry="19" fill="url(#sunny-cheek)"/>
            <ellipse class="sunny-cheek" cx="295" cy="229" rx="32" ry="19" fill="url(#sunny-cheek)"/>
            <g class="sunny-eye sunny-eye-left">
              <ellipse cx="144" cy="181" rx="35" ry="39" fill="url(#sunny-eye-white)"/>
              <g clip-path="url(#sunny-left-eye)"><g id="sunny-left-pupil"><ellipse cx="144" cy="183" rx="21" ry="24" fill="#493126"/><ellipse cx="144" cy="181" rx="17" ry="20" fill="#302623"/><ellipse cx="136" cy="172" rx="6" ry="7" fill="#fff" opacity=".95"/><circle cx="151" cy="191" r="3" fill="#fff" opacity=".75"/></g></g>
            </g>
            <g class="sunny-eye sunny-eye-right">
              <ellipse cx="256" cy="181" rx="35" ry="39" fill="url(#sunny-eye-white)"/>
              <g clip-path="url(#sunny-right-eye)"><g id="sunny-right-pupil"><ellipse cx="256" cy="183" rx="21" ry="24" fill="#493126"/><ellipse cx="256" cy="181" rx="17" ry="20" fill="#302623"/><ellipse cx="248" cy="172" rx="6" ry="7" fill="#fff" opacity=".95"/><circle cx="263" cy="191" r="3" fill="#fff" opacity=".75"/></g></g>
            </g>
            <path class="sunny-wink-eye sunny-wink-left" d="M132 166 L153 181 L132 196" stroke="#4c3527" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
            <path class="sunny-wink-eye sunny-wink-right" d="M268 166 L247 181 L268 196" stroke="#4c3527" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
            <path id="sunny-left-brow" d="M122 132 Q144 123 166 132" stroke="#67422a" stroke-width="6" stroke-linecap="round"/>
            <path id="sunny-right-brow" d="M234 132 Q256 123 278 132" stroke="#67422a" stroke-width="6" stroke-linecap="round"/>
            <g id="sunny-open-mouth">
              <path id="sunny-mouth" fill="#663a30"/>
              <g clip-path="url(#sunny-mouth-clip)"><ellipse id="sunny-tongue" cx="202" cy="268" rx="16" ry="9" fill="#f29b9c"/><path id="sunny-teeth" d="M170 241 H230 V249 Q200 254 170 249Z" fill="#fff9e8" opacity="0"/></g>
            </g>
            <path id="sunny-smile-line" d="M182 246 Q191 260 200 250 Q209 260 218 246" stroke="#663e29" stroke-width="3.8" stroke-linecap="round"/>
          </g>
        </svg>
      </button>
      <span class="sunny-spark" aria-hidden="true">✦</span>
    </div>
    <span id="wink-count" class="sr-only">0</span>
    <p class="sr-only" id="smile-status" role="status" aria-live="polite"></p>
  `

  const orb = root.querySelector<HTMLButtonElement>('#smile-orb')!
  const features = root.querySelector<SVGGElement>('#sunny-features')!
  const leftPupil = root.querySelector<SVGGElement>('#sunny-left-pupil')!
  const rightPupil = root.querySelector<SVGGElement>('#sunny-right-pupil')!
  const leftBrow = root.querySelector<SVGPathElement>('#sunny-left-brow')!
  const rightBrow = root.querySelector<SVGPathElement>('#sunny-right-brow')!
  const mouth = root.querySelector<SVGPathElement>('#sunny-mouth')!
  const mouthMask = root.querySelector<SVGPathElement>('#sunny-mouth-mask')!
  const mouthGroup = root.querySelector<SVGGElement>('#sunny-open-mouth')!
  const smileLine = root.querySelector<SVGPathElement>('#sunny-smile-line')!
  const tongue = root.querySelector<SVGEllipseElement>('#sunny-tongue')!
  const teeth = root.querySelector<SVGPathElement>('#sunny-teeth')!
  const status = root.querySelector<HTMLElement>('#smile-status')!
  const count = root.querySelector<HTMLElement>('#wink-count')!
  const reducedMotion = () => document.documentElement.classList.contains('reduced-motion')
  let expression = 0
  let lastExpressionChange = -Infinity
  let lastExpressionPoint = { x: 0, y: 0 }
  let target = { x: 0, y: 0 }
  const look = { x: 0, y: 0 }
  const face = { ...expressions[0]! }
  let winks = 0
  let winkTimer = 0
  let winkUntil = 0
  let frameId = 0
  let lastFrame = 0
  let running = false
  let gesture: { id: number; x: number; y: number; moved: boolean } | null = null
  let ignoreDragClick = false

  function setExpression(index: number) {
    expression = index
    root.dataset.expression = expressions[index]!.name
  }

  function aim(x: number, y: number, changeExpression = true) {
    const bounds = orb.getBoundingClientRect()
    const radius = Math.max(1, bounds.width / 2)
    target = {
      x: Math.tanh((x - bounds.x - radius) / (radius * 1.3)),
      y: Math.tanh((y - bounds.y - radius) / (radius * 1.3)),
    }
    const now = performance.now()
    if (changeExpression && now - lastExpressionChange > 1050 && Math.hypot(x - lastExpressionPoint.x, y - lastExpressionPoint.y) > 24) {
      // All five expressions keep both eyes open. Winking has a separate click path.
      const next = (expression + 1 + Math.floor(Math.random() * (expressions.length - 1))) % expressions.length
      setExpression(next)
      lastExpressionChange = now
      lastExpressionPoint = { x, y }
    }
  }

  function endWink() {
    clearTimeout(winkTimer)
    winkTimer = 0
    winkUntil = 0
    root.classList.remove('is-winking')
    delete root.dataset.winkEye
  }

  function wink(x?: number, y?: number) {
    if (x !== undefined && y !== undefined) aim(x, y, false)
    clearTimeout(winkTimer)
    setExpression(1)
    root.dataset.winkEye = Math.random() < 0.5 ? 'left' : 'right'
    root.classList.add('is-winking')
    winkUntil = performance.now() + 720
    count.textContent = String(++winks)
    status.textContent = `${winks}번째 눈인사. 클릭한 곳을 바라보며 윙크합니다.`
    winkTimer = window.setTimeout(endWink, 720)
  }

  function render(now: number) {
    frameId = 0
    if (!running || root.hidden || document.hidden) return
    const dt = Math.min((now - lastFrame) / 1000, 0.05)
    lastFrame = now
    const ease = reducedMotion() ? 1 : 1 - Math.exp(-dt * 10)
    look.x += (target.x - look.x) * ease
    look.y += (target.y - look.y) * ease
    const destination = expressions[expression]!
    for (const key of ['width', 'opening', 'leftBrow', 'rightBrow', 'lift'] as const) face[key] += (destination[key] - face[key]) * ease

    const x = look.x, y = look.y
    features.setAttribute('transform', `translate(${x * 13} ${y * 9}) rotate(${x * 1.4} 200 200)`)
    // The slightly different horizontal offsets make both eyes converge naturally.
    leftPupil.setAttribute('transform', `translate(${x * 11 + 1.2 * (1 - Math.abs(x))} ${y * 13})`)
    rightPupil.setAttribute('transform', `translate(${x * 11 - 1.2 * (1 - Math.abs(x))} ${y * 13})`)
    leftBrow.setAttribute('transform', `translate(0 ${face.lift - Math.max(0, -x) * 2}) rotate(${face.leftBrow - y * 2} 144 139)`)
    rightBrow.setAttribute('transform', `translate(0 ${face.lift - Math.max(0, x) * 2}) rotate(${face.rightBrow + y * 2} 256 139)`)
    const w = face.width, h = Math.max(0.1, face.opening)
    const path = `M${200 - w / 2} 246 C${200 - w * 0.24} ${246 - h * 0.2} ${200 + w * 0.24} ${246 - h * 0.2} ${200 + w / 2} 246 C${200 + w * 0.48} ${246 + h} ${200 - w * 0.48} ${246 + h} ${200 - w / 2} 246 Z`
    mouth.setAttribute('d', path)
    mouthMask.setAttribute('d', path)
    mouthGroup.setAttribute('opacity', String(Math.min(1, face.opening / 9)))
    smileLine.setAttribute('opacity', String(Math.max(0, 1 - face.opening / 10)))
    smileLine.setAttribute('d', `M${200 - w / 2} 246 Q${200 - w * 0.25} 260 200 250 Q${200 + w * 0.25} 260 ${200 + w / 2} 246`)
    tongue.setAttribute('cy', String(246 + h * 0.85))
    teeth.setAttribute('opacity', expression === 3 ? '0.95' : '0')
    orb.style.setProperty('--look-x', String(x))
    orb.style.setProperty('--look-y', String(y))
    frameId = requestAnimationFrame(render)
  }

  function start() {
    if (root.hidden || document.hidden) return
    running = true
    if (!frameId) { lastFrame = performance.now(); frameId = requestAnimationFrame(render) }
    if (winkUntil && performance.now() >= winkUntil) endWink()
  }

  function stop() {
    running = false
    cancelAnimationFrame(frameId)
    frameId = 0
    gesture = null
    ignoreDragClick = false
    endWink()
  }

  addEventListener('pointermove', (event) => {
    if (!running || root.hidden || document.hidden || !event.isPrimary) return
    if (gesture?.id === event.pointerId && Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) > 12) gesture.moved = true
    aim(event.clientX, event.clientY)
  })
  root.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !event.isPrimary || (event.target as Element).closest('#smile-reset')) return
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false }
    ignoreDragClick = false
    aim(event.clientX, event.clientY, false)
  })
  addEventListener('pointerup', (event) => {
    if (gesture?.id !== event.pointerId) return
    ignoreDragClick = gesture.moved || Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) > 12
    gesture = null
  })
  addEventListener('pointercancel', () => { gesture = null; ignoreDragClick = true })
  root.addEventListener('click', (event) => {
    if (root.hidden || (event.target as Element).closest('#smile-reset')) return
    if (event.detail !== 0 && ignoreDragClick) { ignoreDragClick = false; return }
    if (event.detail === 0) wink()
    else wink(event.clientX, event.clientY)
  })
  orb.addEventListener('keydown', (event) => {
    if (event.code === 'Space' || event.code === 'Enter') {
      event.preventDefault()
      if (!event.repeat) wink()
      return
    }
    const offsets: Record<string, [number, number]> = { ArrowLeft: [-0.3, 0], ArrowRight: [0.3, 0], ArrowUp: [0, -0.3], ArrowDown: [0, 0.3] }
    const offset = offsets[event.key]
    if (!offset) return
    event.preventDefault()
    target.x = Math.max(-1, Math.min(1, target.x + offset[0]))
    target.y = Math.max(-1, Math.min(1, target.y + offset[1]))
    if (performance.now() - lastExpressionChange > 1050) {
      setExpression((expression + 1 + Math.floor(Math.random() * 4)) % expressions.length)
      lastExpressionChange = performance.now()
    }
  })
  root.querySelector('#smile-reset')!.addEventListener('click', () => {
    endWink()
    target = { x: 0, y: 0 }
    setExpression(0)
    lastExpressionChange = performance.now()
    winks = 0
    count.textContent = '0'
    status.textContent = '표정과 시선, 윙크 횟수를 초기화했습니다.'
  })
  addEventListener('blur', () => { target = { x: 0, y: 0 } })
  document.addEventListener('pointerleave', () => { target = { x: 0, y: 0 } })
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else if (!root.hidden) start() })
  setExpression(0)
  return { activate: start, deactivate: stop }
}
