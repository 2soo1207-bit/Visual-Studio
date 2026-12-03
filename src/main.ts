import './style.css'
import { burstParticles, samplePath, type Point, type Spark } from './fireworks.ts'
import { paintCloudTitle, paintMoon } from './atmosphere.ts'
import { createBubbleRoom } from './bubbles.ts'
import { createSmileRoom } from './smile.ts'
import { createIceCreamRoom } from './ice-cream.ts'
import { createIkebanaRoom } from './ikebana.ts'
import { createTypingRoom } from './typing.ts'
import { createClawRoom } from './claw.ts'
import { createParkRoom } from './park.ts'
import { createTetrisRoom } from './tetris.ts'
import { createWaterTouchRoom } from './watertouch.ts'
import { createCottonCandyRoom } from './cotton-candy.ts'
import { createFlowerLeafRoom } from './flower-leaf.ts'
import { createChristmasRoom } from './christmas.ts'
import { createRubberHumanRoom } from './rubber-human.ts'
import { createMinecraftRoom } from './minecraft.ts'
import { createHumanPacmanRoom } from './human-pacman.ts'
import { createGuestbookRoom } from './guestbook.ts'

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <nav class="scene-tabs" role="tablist" aria-label="놀이 선택">
    <button id="guestbook-tab" type="button" role="tab" aria-selected="true" aria-controls="guestbook-view" data-scene="guestbook"><span aria-hidden="true">▤</span> 방명록</button>
    <button id="night-tab" type="button" role="tab" aria-selected="false" aria-controls="night-view" data-scene="night" tabindex="-1"><span aria-hidden="true">☾</span> 밤하늘</button>
    <button id="bubbles-tab" type="button" role="tab" aria-selected="false" aria-controls="bubble-view" data-scene="bubbles" tabindex="-1"><span class="tab-bubbles" aria-hidden="true">⠿</span> 뽁뽁이</button>
    <button id="smile-tab" type="button" role="tab" aria-selected="false" aria-controls="smile-view" data-scene="smile" tabindex="-1"><span aria-hidden="true">☻</span> 스마일 구</button>
    <button id="icecream-tab" type="button" role="tab" aria-selected="false" aria-controls="icecream-view" data-scene="icecream" tabindex="-1"><svg class="tab-cone" viewBox="0 0 18 22" fill="none" aria-hidden="true"><path d="m4 13 5 8 5-8M3 12c-2-3 0-5 3-5-1-3 3-4 3-6 1 4 6 4 4 7 4 1 4 5 1 5H4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg> 아이스크림</button>
    <button id="ikebana-tab" type="button" role="tab" aria-selected="false" aria-controls="ikebana-view" data-scene="ikebana" tabindex="-1"><span aria-hidden="true">✳</span> IKEBANA</button>
    <button id="typing-tab" type="button" role="tab" aria-selected="false" aria-controls="typing-view" data-scene="typing" tabindex="-1"><span aria-hidden="true">ㄱ</span> 타자 게임</button>
    <button id="claw-tab" type="button" role="tab" aria-selected="false" aria-controls="claw-view" data-scene="claw" tabindex="-1"><span aria-hidden="true">♧</span> 인형뽑기</button>
    <button id="park-tab" type="button" role="tab" aria-selected="false" aria-controls="park-view" data-scene="park" tabindex="-1"><span aria-hidden="true">✿</span> 놀이공원</button>
    <button id="tetris-tab" type="button" role="tab" aria-selected="false" aria-controls="tetris-view" data-scene="tetris" tabindex="-1"><span aria-hidden="true">▦</span> 테트리스</button>
    <button id="water-tab" type="button" role="tab" aria-selected="false" aria-controls="water-view" data-scene="water" tabindex="-1"><span aria-hidden="true">◌</span> WaterTouch</button>
    <button id="cotton-tab" type="button" role="tab" aria-selected="false" aria-controls="cotton-view" data-scene="cotton" tabindex="-1"><span aria-hidden="true">♧</span> Cotton Candy</button>
    <button id="botanical-tab" type="button" role="tab" aria-selected="false" aria-controls="botanical-view" data-scene="botanical" tabindex="-1"><span aria-hidden="true">❋</span> Flower &amp; Leaf</button>
    <button id="christmas-tab" type="button" role="tab" aria-selected="false" aria-controls="christmas-view" data-scene="christmas" tabindex="-1"><span aria-hidden="true">✧</span> Christmas</button>
    <button id="rubber-tab" type="button" role="tab" aria-selected="false" aria-controls="rubber-view" data-scene="rubber" tabindex="-1"><span aria-hidden="true">〰</span> 고무 인간</button>
    <button id="minecraft-tab" type="button" role="tab" aria-selected="false" aria-controls="minecraft-view" data-scene="minecraft" tabindex="-1"><span aria-hidden="true">⚔</span> MineCraft</button>
    <button id="pacman-tab" type="button" role="tab" aria-selected="false" aria-controls="pacman-view" data-scene="pacman" tabindex="-1"><svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M17 4a9 9 0 1 0 0 12l-7-6Z" fill="currentColor"/><circle cx="10" cy="5" r="1" fill="#352448"/></svg> HUMAN PAC-MAN</button>
  </nav>
  <main id="night-view" class="night" role="tabpanel" aria-labelledby="night-tab">
    <canvas id="sky" aria-hidden="true"></canvas>
    <canvas id="fireworks" tabindex="0" role="application" aria-label="폭죽 놀이. 클릭하거나 터치하면 폭죽이 터집니다. 길게 누르면 더 커지고, 드래그한 뒤 놓으면 경로를 따라 터집니다. 키보드 Enter 또는 스페이스로도 터뜨릴 수 있습니다."></canvas>
    <header class="masthead">
      <a class="wordmark" href="./" aria-label="밤하늘 처음으로"><span class="brand-star">✳</span> NIGHT CANVAS</a>
      <div class="header-actions"><button id="reset" type="button" aria-label="폭죽과 카운트 초기화"><span aria-hidden="true">↺</span> 처음으로</button></div>
    </header>
    <div class="intro">
      <h1 class="cloud-title" data-title="바이브코딩 워크숍">바이브코딩 워크숍</h1>
    </div>
    <svg class="horizon" viewBox="0 0 1440 230" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 125 Q130 80 245 133 T480 121 T725 142 T970 100 T1215 131 T1440 112 V230 H0Z" fill="#111a2b" opacity=".35"/>
      <path d="M0 151 Q150 170 270 145 T540 167 T825 150 T1060 161 T1270 137 T1440 154 V230 H0Z" fill="#080f1d" opacity=".8"/>
      <path d="M0 181 Q140 158 330 187 T660 179 T1010 195 T1230 173 T1440 184 V230 H0Z" fill="#060c16"/>
    </svg>
    <footer class="footer">
      <div class="interaction-guide" aria-label="사용 방법">
        <div class="guide-item"><span class="guide-icon" aria-hidden="true">✧</span><div><strong>클릭·터치</strong><span>누른 위치에 폭죽</span></div></div>
        <span class="guide-divider"></span>
        <div class="guide-item"><span class="guide-icon hold-icon" aria-hidden="true">◉</span><div><strong>길게 누르기</strong><span>오래 누를수록 크게</span></div></div>
        <span class="guide-divider"></span>
        <div class="guide-item"><svg class="guide-icon" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M4 21C3 7 12 3 12 12S23 23 24 6" stroke="currentColor" stroke-width="1.2" stroke-dasharray="2 3" stroke-linecap="round"/><path d="m20 8 4-3 1 5" stroke="currentColor" stroke-width="1.2"/></svg><div><strong>드래그</strong><span>이동 경로를 따라 폭발</span></div></div>
      </div>
      <div class="colophon"><span class="moment-counter">폭죽 <span id="count">0</span>회</span><button id="motion" type="button" aria-pressed="false">움직임 줄이기</button></div>
    </footer>
    <p id="announcement" class="sr-only" role="status" aria-live="polite"></p>
  </main>
  <section id="bubble-view" class="bubble-room" role="tabpanel" aria-labelledby="bubbles-tab" hidden></section>
  <section id="smile-view" class="smile-room" role="tabpanel" aria-labelledby="smile-tab" hidden></section>
  <section id="icecream-view" class="ice-room" role="tabpanel" aria-labelledby="icecream-tab" hidden></section>
  <section id="ikebana-view" class="ike-room" role="tabpanel" aria-labelledby="ikebana-tab" hidden></section>
  <section id="claw-view" class="claw-room" role="tabpanel" aria-labelledby="claw-tab" hidden></section>
  <section id="park-view" class="park-room" role="tabpanel" aria-labelledby="park-tab" hidden></section>
  <section id="tetris-view" class="tetris-room" role="tabpanel" aria-labelledby="tetris-tab" hidden></section>
  <section id="water-view" class="water-room" role="tabpanel" aria-labelledby="water-tab" hidden></section>
  <section id="cotton-view" class="cotton-room" role="tabpanel" aria-labelledby="cotton-tab" hidden></section>
  <section id="botanical-view" class="fl-room" role="tabpanel" aria-labelledby="botanical-tab" hidden></section>
  <section id="christmas-view" class="cm-room" role="tabpanel" aria-labelledby="christmas-tab" hidden></section>
  <section id="rubber-view" class="rh-room" role="tabpanel" aria-labelledby="rubber-tab" hidden></section>
  <section id="minecraft-view" class="mc-room" role="tabpanel" aria-labelledby="minecraft-tab" hidden></section>
  <section id="pacman-view" class="hp-room" role="tabpanel" aria-labelledby="pacman-tab" hidden></section>
  <section id="typing-view" class="type-room" role="tabpanel" aria-labelledby="typing-tab" hidden></section>
  <section id="guestbook-view" class="gb-room" role="tabpanel" aria-labelledby="guestbook-tab" hidden></section>
`

const nightView = document.querySelector<HTMLElement>('#night-view')!
const bubbleView = document.querySelector<HTMLElement>('#bubble-view')!
const bubbleRoom = createBubbleRoom(bubbleView)
const smileView = document.querySelector<HTMLElement>('#smile-view')!
const smileRoom = createSmileRoom(smileView)
const iceView = document.querySelector<HTMLElement>('#icecream-view')!
const iceRoom = createIceCreamRoom(iceView)
const ikebanaView = document.querySelector<HTMLElement>('#ikebana-view')!
const ikebanaRoom = createIkebanaRoom(ikebanaView)
const typingView = document.querySelector<HTMLElement>('#typing-view')!
const typingRoom = createTypingRoom(typingView)
const clawView = document.querySelector<HTMLElement>('#claw-view')!
const clawRoom = createClawRoom(clawView)
const parkView = document.querySelector<HTMLElement>('#park-view')!
const parkRoom = createParkRoom(parkView)
const tetrisView = document.querySelector<HTMLElement>('#tetris-view')!
const tetrisRoom = createTetrisRoom(tetrisView)
const waterView = document.querySelector<HTMLElement>('#water-view')!
const waterRoom = createWaterTouchRoom(waterView)
const cottonView = document.querySelector<HTMLElement>('#cotton-view')!
const cottonRoom = createCottonCandyRoom(cottonView)
const botanicalView = document.querySelector<HTMLElement>('#botanical-view')!
const botanicalRoom = createFlowerLeafRoom(botanicalView)
const christmasView = document.querySelector<HTMLElement>('#christmas-view')!
const christmasRoom = createChristmasRoom(christmasView)
const rubberView = document.querySelector<HTMLElement>('#rubber-view')!
const rubberRoom = createRubberHumanRoom(rubberView)
const minecraftView = document.querySelector<HTMLElement>('#minecraft-view')!
const minecraftRoom = createMinecraftRoom(minecraftView)
const pacmanView = document.querySelector<HTMLElement>('#pacman-view')!
let pacmanRoom:ReturnType<typeof createHumanPacmanRoom>|undefined
const guestbookView = document.querySelector<HTMLElement>('#guestbook-view')!
let guestbookRoom: ReturnType<typeof createGuestbookRoom> | undefined
const canvas = document.querySelector<HTMLCanvasElement>('#fireworks')!
const sky = document.querySelector<HTMLCanvasElement>('#sky')!
const heading = document.querySelector<HTMLHeadingElement>('.cloud-title')!
const ctx = canvas.getContext('2d')!
const skyCtx = sky.getContext('2d')!
const countElement = document.querySelector<HTMLSpanElement>('#count')!
const announcement = document.querySelector<HTMLParagraphElement>('#announcement')!
const motionButton = document.querySelector<HTMLButtonElement>('#motion')!
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)')
let reducedMotion = motionPreference.matches
let width = innerWidth
let height = innerHeight
let particles: Spark[] = []
let flashes: { x: number; y: number; life: number; hue: number; size: number }[] = []
let queue: { point: Point; charge: number; time: number }[] = []
let total = 0
let lastFrame = performance.now()
let animationId = 0
let active: { id: number; start: number; points: Point[]; current: Point } | null = null

function setMotion(value: boolean) {
  reducedMotion = value
  motionButton.setAttribute('aria-pressed', String(value))
  motionButton.textContent = value ? '움직임 줄임 · 켜짐' : '움직임 줄이기'
  document.documentElement.classList.toggle('reduced-motion', value)
}
setMotion(reducedMotion)
motionButton.addEventListener('click', () => setMotion(!reducedMotion))
motionPreference.addEventListener('change', (event) => setMotion(event.matches))

function resize() {
  if (nightView.hidden) return
  width = innerWidth
  height = innerHeight
  const ratio = Math.min(devicePixelRatio || 1, 2)
  for (const layer of [canvas, sky]) {
    layer.width = Math.round(width * ratio)
    layer.height = Math.round(height * ratio)
    layer.style.width = `${width}px`
    layer.style.height = `${height}px`
    layer.getContext('2d')!.setTransform(ratio, 0, 0, ratio, 0, 0)
  }
  paintSky()
  paintCloudTitle(heading)
  cancelGesture()
}

function paintSky() {
  skyCtx.clearRect(0, 0, width, height)
  const clouds = [
    [0.22, 0.30, 0.34, '122, 139, 171', 0.045],
    [0.57, 0.33, 0.34, '173, 174, 192', 0.055],
    [0.78, 0.41, 0.28, '107, 131, 159', 0.04],
    [0.45, 0.77, 0.45, '63, 93, 128', 0.035],
  ] as const
  for (const [x, y, radius, color, alpha] of clouds) {
    skyCtx.save()
    skyCtx.translate(width * x, height * y)
    skyCtx.scale(1, 0.27)
    const r = width * radius
    const fog = skyCtx.createRadialGradient(0, 0, 0, 0, 0, r)
    fog.addColorStop(0, `rgba(${color}, ${alpha})`)
    fog.addColorStop(0.5, `rgba(${color}, ${alpha * 0.45})`)
    fog.addColorStop(1, `rgba(${color}, 0)`)
    skyCtx.fillStyle = fog
    skyCtx.fillRect(-r, -r, r * 2, r * 2)
    skyCtx.restore()
  }
  let seed = 71243
  const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
  const starCount = Math.min(650, Math.round(width * height / 1800))
  for (let i = 0; i < starCount; i++) {
    const x = random() * width
    const y = random() * height * 0.89
    const radius = 0.35 + random() ** 4 * 1.15
    const alpha = (0.15 + random() * 0.65) * (1 - y / height * 0.55)
    skyCtx.fillStyle = `rgba(209, 220, 241, ${alpha})`
    skyCtx.beginPath()
    skyCtx.arc(x, y, radius, 0, Math.PI * 2)
    skyCtx.fill()
    if (radius > 1.2) {
      skyCtx.strokeStyle = `rgba(205, 221, 255, ${alpha * 0.3})`
      skyCtx.lineWidth = 0.6
      skyCtx.beginPath()
      skyCtx.moveTo(x - 4, y); skyCtx.lineTo(x + 4, y)
      skyCtx.moveTo(x, y - 4); skyCtx.lineTo(x, y + 4)
      skyCtx.stroke()
    }
  }
  paintMoon(skyCtx, width, height)
}

function explode(point: Point, charge: number) {
  const sparks = burstParticles(point, charge, reducedMotion)
  particles.push(...sparks)
  // Bound memory and draw cost after long or repeated gestures.
  if (particles.length > 2400) particles.splice(0, particles.length - 2400)
  flashes.push({ ...point, life: 1, hue: sparks[0]!.hue, size: 22 + charge * 24 })
  if (flashes.length > 40) flashes.shift()
  countElement.textContent = String(++total)
}

function finishGesture(event: PointerEvent) {
  if (!active || event.pointerId !== active.id) return
  const gesture = active
  gesture.points.push({ x: event.clientX, y: event.clientY })
  const charge = Math.min((performance.now() - gesture.start) / 2200, 1)
  const points = samplePath(gesture.points)
  const now = performance.now()
  points.forEach((point, index) => queue.push({ point, charge, time: now + index * (reducedMotion ? 115 : 75) }))
  if (queue.length > 96) queue.splice(0, queue.length - 96)
  queue.sort((a, b) => a.time - b.time)
  cancelGesture()
  announcement.textContent = points.length > 1 ? `경로를 따라 폭죽 ${points.length}개가 피어납니다.` : '밤하늘에 폭죽이 피어납니다.'
}

function cancelGesture() {
  if (!active) return
  const id = active.id
  active = null
  if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
  canvas.classList.remove('is-holding')
}

canvas.addEventListener('pointerdown', (event) => {
  if (active || !event.isPrimary || event.button !== 0) return
  event.preventDefault()
  canvas.focus({ preventScroll: true })
  const point = { x: event.clientX, y: event.clientY }
  active = { id: event.pointerId, start: performance.now(), points: [point], current: point }
  canvas.setPointerCapture(event.pointerId)
  canvas.classList.add('is-holding')
})
canvas.addEventListener('pointermove', (event) => {
  if (!active || event.pointerId !== active.id) return
  const events = event.getCoalescedEvents?.() ?? []
  for (const move of events.length ? events : [event]) {
    const point = { x: move.clientX, y: move.clientY }
    const last = active.points[active.points.length - 1]!
    if (Math.hypot(point.x - last.x, point.y - last.y) >= 5) active.points.push(point)
    active.current = point
  }
  if (active.points.length > 2000) {
    active.points = active.points.filter((_, index) => index % 2 === 0 || index === active!.points.length - 1)
  }
})
canvas.addEventListener('pointerup', finishGesture)
canvas.addEventListener('pointercancel', cancelGesture)
canvas.addEventListener('lostpointercapture', cancelGesture)
canvas.addEventListener('contextmenu', (event) => event.preventDefault())
canvas.addEventListener('keydown', (event) => {
  if ((event.code === 'Space' || event.code === 'Enter') && !event.repeat) {
    event.preventDefault()
    explode({ x: width * (0.2 + Math.random() * 0.6), y: height * (0.24 + Math.random() * 0.4) }, 0.35)
    announcement.textContent = '밤하늘에 폭죽이 피어납니다.'
  }
})
document.querySelector('#reset')!.addEventListener('click', () => {
  cancelGesture(); particles = []; flashes = []; queue = []; total = 0
  countElement.textContent = '0'
  ctx.clearRect(0, 0, width, height)
  announcement.textContent = '하늘을 비웠습니다. 새로운 빛을 피워보세요.'
})

function drawGesture(now: number) {
  if (!active) return
  const { points, current, start } = active
  const charge = Math.min((now - start) / 2200, 1)
  ctx.save()
  ctx.strokeStyle = 'rgba(219, 211, 177, 0.36)'
  ctx.lineWidth = 1
  ctx.setLineDash([2, 7])
  ctx.beginPath()
  points.forEach((point, index) => index === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y))
  ctx.lineTo(current.x, current.y)
  ctx.stroke()
  ctx.setLineDash([])
  const radius = 15 + charge * 25
  ctx.strokeStyle = 'rgba(231, 220, 192, 0.2)'
  ctx.beginPath(); ctx.arc(current.x, current.y, radius, 0, Math.PI * 2); ctx.stroke()
  ctx.strokeStyle = 'rgba(255, 229, 167, 0.9)'
  ctx.lineWidth = 1.7
  ctx.beginPath(); ctx.arc(current.x, current.y, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * charge); ctx.stroke()
  const glow = ctx.createRadialGradient(current.x, current.y, 0, current.x, current.y, radius)
  glow.addColorStop(0, `rgba(250, 222, 166, ${0.1 + charge * 0.2})`)
  glow.addColorStop(1, 'rgba(250, 222, 166, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(current.x - radius, current.y - radius, radius * 2, radius * 2)
  ctx.fillStyle = '#fff1d3'
  ctx.beginPath(); ctx.arc(current.x, current.y, 2, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = 'rgba(230, 220, 200, 0.7)'
  ctx.font = '10px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(charge >= 1 ? '가득 찬 빛' : '빛을 모으는 중', current.x, current.y + radius + 20)
  ctx.restore()
}

function frame(now: number) {
  animationId = 0
  if (nightView.hidden || document.hidden) return
  const dt = Math.min((now - lastFrame) / 1000, 0.04)
  lastFrame = now
  while (queue.length && queue[0]!.time <= now) {
    const burst = queue.shift()!
    explode(burst.point, burst.charge)
  }
  ctx.clearRect(0, 0, width, height)
  ctx.globalCompositeOperation = 'lighter'
  particles = particles.filter((spark) => spark.life > 0)
  for (const spark of particles) {
    spark.life -= dt
    const drag = Math.exp(-1.25 * dt)
    spark.vx *= drag
    spark.vy = spark.vy * drag + (reducedMotion ? 12 : 42) * dt
    spark.tail.unshift({ x: spark.x, y: spark.y })
    if (spark.tail.length > (reducedMotion ? 2 : 7)) spark.tail.pop()
    spark.x += spark.vx * dt; spark.y += spark.vy * dt
    const alpha = Math.max(0, spark.life / spark.duration)
    const shimmer = spark.twinkle ? 0.65 + Math.sin(spark.life * 26) * 0.35 : 1
    ctx.strokeStyle = `hsla(${spark.hue}, 95%, 72%, ${alpha * shimmer * 0.65})`
    ctx.lineWidth = Math.max(0.1, spark.size * alpha)
    ctx.beginPath(); ctx.moveTo(spark.x, spark.y)
    for (const position of spark.tail) ctx.lineTo(position.x, position.y)
    ctx.stroke()
    ctx.fillStyle = `hsla(${spark.hue}, 90%, 85%, ${alpha * shimmer})`
    ctx.beginPath(); ctx.arc(spark.x, spark.y, Math.max(0.2, spark.size * alpha), 0, Math.PI * 2); ctx.fill()
  }
  flashes = flashes.filter((flash) => flash.life > 0)
  for (const flash of flashes) {
    flash.life -= dt * 3
    if (flash.life <= 0) continue
    const radius = flash.size * (2 - flash.life)
    const glow = ctx.createRadialGradient(flash.x, flash.y, 0, flash.x, flash.y, radius)
    glow.addColorStop(0, `hsla(${flash.hue}, 90%, 86%, ${flash.life * (reducedMotion ? 0.12 : 0.3)})`)
    glow.addColorStop(1, `hsla(${flash.hue}, 90%, 70%, 0)`)
    ctx.fillStyle = glow
    ctx.fillRect(flash.x - radius, flash.y - radius, radius * 2, radius * 2)
  }
  ctx.globalCompositeOperation = 'source-over'
  drawGesture(now)
  animationId = requestAnimationFrame(frame)
}

addEventListener('resize', resize)
addEventListener('blur', cancelGesture)
document.addEventListener('visibilitychange', () => {
  cancelGesture()
  cancelAnimationFrame(animationId)
  if (document.hidden || nightView.hidden) { queue = []; particles = []; flashes = [] }
  else { lastFrame = performance.now(); animationId = requestAnimationFrame(frame) }
})
resize()
void document.fonts.ready.then(() => { if (!nightView.hidden) paintCloudTitle(heading) })
animationId = requestAnimationFrame(frame)

const tabs = [...document.querySelectorAll<HTMLButtonElement>('.scene-tabs [role="tab"]')]
function revealSelectedTab() {
  const selectedTab = tabs.find(tab => tab.getAttribute('aria-selected') === 'true')
  if (!selectedTab) return
  const tabBar = selectedTab.parentElement!
  if (selectedTab.offsetLeft < tabBar.scrollLeft) tabBar.scrollLeft = selectedTab.offsetLeft
  else if (selectedTab.offsetLeft + selectedTab.offsetWidth > tabBar.scrollLeft + tabBar.clientWidth) tabBar.scrollLeft = selectedTab.offsetLeft + selectedTab.offsetWidth - tabBar.clientWidth
}
function selectScene(scene: string, updateHistory = false) {
  const selectedScene = scene === 'night' || scene === 'bubbles' || scene === 'smile' || scene === 'icecream' || scene === 'ikebana' || scene === 'typing' || scene === 'claw' || scene === 'park' || scene === 'tetris' || scene === 'water' || scene === 'cotton' || scene === 'botanical' || scene === 'christmas' || scene === 'rubber' || scene === 'minecraft' || scene === 'pacman' || scene === 'guestbook' ? scene : 'guestbook'
  cancelGesture()
  cancelAnimationFrame(animationId)
  animationId = 0
  queue = []; particles = []; flashes = []
  ctx.clearRect(0, 0, width, height)
  bubbleRoom.deactivate()
  smileRoom.deactivate()
  iceRoom.deactivate()
  ikebanaRoom.deactivate()
  typingRoom.deactivate()
  clawRoom.deactivate()
  parkRoom.deactivate()
  tetrisRoom.deactivate()
  waterRoom.deactivate()
  cottonRoom.deactivate()
  botanicalRoom.deactivate()
  christmasRoom.deactivate()
  rubberRoom.deactivate()
  minecraftRoom.deactivate()
  pacmanRoom?.deactivate()
  guestbookRoom?.deactivate()
  guestbookView.hidden = selectedScene !== 'guestbook'
  nightView.hidden = selectedScene !== 'night'
  bubbleView.hidden = selectedScene !== 'bubbles'
  smileView.hidden = selectedScene !== 'smile'
  iceView.hidden = selectedScene !== 'icecream'
  ikebanaView.hidden = selectedScene !== 'ikebana'
  typingView.hidden = selectedScene !== 'typing'
  clawView.hidden = selectedScene !== 'claw'
  parkView.hidden = selectedScene !== 'park'
  tetrisView.hidden = selectedScene !== 'tetris'
  waterView.hidden = selectedScene !== 'water'
  cottonView.hidden = selectedScene !== 'cotton'
  botanicalView.hidden = selectedScene !== 'botanical'
  christmasView.hidden = selectedScene !== 'christmas'
  rubberView.hidden = selectedScene !== 'rubber'
  minecraftView.hidden = selectedScene !== 'minecraft'
  pacmanView.hidden = selectedScene !== 'pacman'
  document.documentElement.dataset.scene = selectedScene
  for (const tab of tabs) {
    const selected = tab.dataset.scene === selectedScene
    tab.setAttribute('aria-selected', String(selected))
    tab.tabIndex = selected ? 0 : -1
  }
  revealSelectedTab()
  if (selectedScene === 'bubbles') bubbleRoom.activate()
  else if (selectedScene === 'smile') smileRoom.activate()
  else if (selectedScene === 'icecream') iceRoom.activate()
  else if (selectedScene === 'ikebana') ikebanaRoom.activate()
  else if (selectedScene === 'typing') typingRoom.activate()
  else if (selectedScene === 'claw') clawRoom.activate()
  else if (selectedScene === 'park') parkRoom.activate()
  else if (selectedScene === 'tetris') void tetrisRoom.activate()
  else if (selectedScene === 'water') waterRoom.activate()
  else if (selectedScene === 'cotton') cottonRoom.activate()
  else if (selectedScene === 'botanical') void botanicalRoom.activate()
  else if (selectedScene === 'christmas') christmasRoom.activate()
  else if (selectedScene === 'rubber') rubberRoom.activate()
  else if (selectedScene === 'minecraft') minecraftRoom.activate()
  else if (selectedScene === 'pacman') {
    pacmanRoom??=createHumanPacmanRoom(pacmanView)
    pacmanRoom.activate()
  }
  else if (selectedScene === 'guestbook') {
    guestbookRoom ??= createGuestbookRoom(guestbookView)
    void guestbookRoom.activate()
  }
  else {
    resize()
    lastFrame = performance.now()
    if (!document.hidden) animationId = requestAnimationFrame(frame)
  }
  const titles = { night: '바이브코딩 워크숍 · Night Canvas', bubbles: '뽁뽁이 · Bubble Room', smile: '스마일 구 · Hello, Sunny', icecream: '아이스크림 쌓기', ikebana: 'IKEBANA · Floral Studio', typing: '타자 낙하 · Type & Fall', claw: '인형뽑기 · The Plush Club', park: '놀이공원 · Our Little Park', tetris: '테트리스 · Retro Console', water: 'WaterTouch · 손끝으로 만드는 물결', cotton: 'Cotton Candy · 손끝으로 감는 솜사탕', botanical: 'Flower & Leaf · 손끝의 정원', christmas: 'Christmas Magic · 손끝의 크리스마스', rubber:'고무 인간 · Rubber Human', minecraft:'MineCraft · Camera Edition', pacman:'HUMAN PAC-MAN · Face Controlled Arcade', guestbook:'방명록 · Night Canvas' }
  const colors = { night: '#070d19', bubbles: '#e7eeed', smile: '#a5dfff', icecream: '#faf7ee', ikebana: '#f6f6ef', typing: '#f5f5f9', claw: '#ebeae5', park: '#b9dcee', tetris: '#f2f1ec', water: '#07131c', cotton: '#eee7e1', botanical: '#dce5da', christmas: '#111b31', rubber:'#171b25', minecraft:'#182321', pacman:'#352448', guestbook:'#0b1323' }
  document.title = titles[selectedScene]
  document.querySelector('meta[name="theme-color"]')!.setAttribute('content', colors[selectedScene])
  const hash = `#${selectedScene}`
  if (updateHistory && location.hash !== hash) history.pushState(null, '', hash)
}
for (const [index, tab] of tabs.entries()) {
  tab.addEventListener('click', () => selectScene(tab.dataset.scene!, true))
  tab.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length
    tabs[next]!.focus()
    selectScene(tabs[next]!.dataset.scene!, true)
  })
}
addEventListener('popstate', () => selectScene(location.hash.slice(1)))
addEventListener('hashchange', () => selectScene(location.hash.slice(1)))
addEventListener('resize', revealSelectedTab)
selectScene(location.hash.slice(1))
document.querySelector('#boot-status')?.remove()
