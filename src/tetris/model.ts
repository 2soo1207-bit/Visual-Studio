export const COLUMNS = 10
export const ROWS = 20
export const KINDS = ['I', 'J', 'L', 'O', 'S', 'T', 'Z'] as const
export type Kind = typeof KINDS[number]
export type Phase = 'ready' | 'playing' | 'clearing' | 'paused' | 'over'
export type GameEvent = 'move' | 'rotate' | 'drop' | 'lock' | 'line' | 'start' | 'pause' | 'over'
export type Piece = { kind: Kind; x: number; y: number; rotation: number }
export function seededRandom(seed: number) {
  let state = seed >>> 0
  if (!state) state = 0x6d2b79f5
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 0x100000000
  }
}
export const SHAPES: Record<Kind, number[][]> = {
  I: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],
  J: [[1,0,0],[1,1,1],[0,0,0]], L: [[0,0,1],[1,1,1],[0,0,0]],
  O: [[1,1],[1,1]], S: [[0,1,1],[1,1,0],[0,0,0]],
  T: [[0,1,0],[1,1,1],[0,0,0]], Z: [[1,1,0],[0,1,1],[0,0,0]],
}
const COMMON_KICKS = [ [[0,0],[-1,0],[-1,-1],[0,2],[-1,2]], [[0,0],[1,0],[1,1],[0,-2],[1,-2]], [[0,0],[1,0],[1,-1],[0,2],[1,2]], [[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]] ]
const I_KICKS = [ [[0,0],[-2,0],[1,0],[-2,1],[1,-2]], [[0,0],[-1,0],[2,0],[-1,-2],[2,1]], [[0,0],[2,0],[-1,0],[2,-1],[-1,2]], [[0,0],[1,0],[-2,0],[1,2],[-2,-1]] ]
export function matrix(kind: Kind, rotation = 0) {
  let result = SHAPES[kind].map(row => [...row])
  for (let i = 0; i < ((rotation % 4) + 4) % 4; i++) result = result[0]!.map((_, x) => result.map(row => row[x]!).reverse())
  return result
}
export function cells(piece: Piece) {
  const result: { x: number; y: number }[] = []
  matrix(piece.kind, piece.rotation).forEach((row, y) => row.forEach((value, x) => { if (value) result.push({ x: piece.x + x, y: piece.y + y }) }))
  return result
}
export class TetrisGame {
  board = Array.from({ length: ROWS }, () => Array<number>(COLUMNS).fill(0))
  phase: Phase = 'ready'
  piece: Piece | null = null
  next: Kind[] = []
  score = 0
  highScore = 0
  lines = 0
  clearing: number[] = []
  clearTime = 0
  revision = 0
  onEvent?: (event: GameEvent) => void
  onHighScore?: (score: number) => void
  private random: () => number
  private bag: Kind[] = []
  private fallTime = 0
  private lockTime = 0
  private lockResets = 0
  private resumePhase: 'playing' | 'clearing' = 'playing'
  constructor(random = Math.random, highScore = 0) { this.random = random; this.highScore = Math.max(0, highScore); this.refill() }
  resetRandom(random: () => number) { this.random = random; this.bag = []; this.next = [] }
  get level() { return 1 + Math.floor(this.lines / 10) }
  get fallInterval() { return Math.max(.065, .78 * Math.pow(.80, this.level - 1)) }
  private refill() {
    while (this.next.length < 5) {
      if (!this.bag.length) {
        this.bag = [...KINDS]
        for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(this.random() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j]!, this.bag[i]!] }
      }
      this.next.push(this.bag.pop()!)
    }
  }
  start() {
    this.board = Array.from({ length: ROWS }, () => Array<number>(COLUMNS).fill(0))
    this.score = 0; this.lines = 0; this.clearing = []; this.clearTime = 0; this.next = []; this.bag = []
    this.fallTime = this.lockTime = this.lockResets = 0
    this.refill(); this.phase = 'playing'; this.spawn(); this.revision++; this.onEvent?.('start')
  }
  toggle() {
    if (this.phase === 'ready' || this.phase === 'over') this.start()
    else if (this.phase === 'paused') { this.phase = this.resumePhase; this.onEvent?.('start') }
    else { this.resumePhase = this.phase; this.phase = 'paused'; this.onEvent?.('pause') }
    this.revision++
  }
  pause() { if (this.phase === 'playing' || this.phase === 'clearing') this.toggle() }
  private spawn() {
    const kind = this.next.shift()!; this.refill()
    this.piece = { kind, x: Math.floor((COLUMNS - SHAPES[kind][0]!.length) / 2), y: -1, rotation: 0 }
    this.fallTime = this.lockTime = this.lockResets = 0
    if (!this.fits(this.piece)) this.gameOver()
    this.revision++
  }
  fits(piece: Piece) { return cells(piece).every(({ x, y }) => x >= 0 && x < COLUMNS && y < ROWS && (y < 0 || !this.board[y]![x])) }
  private grounded() { return !!this.piece && !this.fits({ ...this.piece, y: this.piece.y + 1 }) }
  private adjusted(wasGrounded: boolean) {
    if (wasGrounded && this.lockResets < 15) { this.lockTime = 0; this.lockResets++ }
    if (!this.grounded()) this.lockTime = 0
    this.revision++
  }
  move(direction: -1 | 1) {
    if (this.phase !== 'playing' || !this.piece) return false
    const candidate = { ...this.piece, x: this.piece.x + direction }
    if (!this.fits(candidate)) return false
    const grounded = this.grounded(); this.piece = candidate; this.adjusted(grounded); this.onEvent?.('move'); return true
  }
  rotate() {
    if (this.phase !== 'playing' || !this.piece) return false
    const grounded = this.grounded(), rotation = (this.piece.rotation + 1) % 4
    const kicks = this.piece.kind === 'O' ? [[0,0]] : (this.piece.kind === 'I' ? I_KICKS : COMMON_KICKS)[this.piece.rotation]!
    for (const [x, y] of kicks) {
      const candidate = { ...this.piece, x: this.piece.x + x!, y: this.piece.y + y!, rotation }
      if (this.fits(candidate)) { this.piece = candidate; this.adjusted(grounded); this.onEvent?.('rotate'); return true }
    }
    return false
  }
  softDrop() {
    if (this.phase !== 'playing' || !this.piece) return false
    if (!this.fits({ ...this.piece, y: this.piece.y + 1 })) return false
    this.piece.y++; this.fallTime = 0; this.lockTime = 0; this.addScore(1); this.revision++; return true
  }
  hardDrop() {
    if (this.phase !== 'playing' || !this.piece) return false
    let distance = 0
    while (this.fits({ ...this.piece, y: this.piece.y + 1 })) { this.piece.y++; distance++ }
    this.addScore(distance * 2); this.onEvent?.('drop'); this.lock(); return true
  }
  private addScore(points: number) {
    this.score += points
    if (this.score > this.highScore) { this.highScore = this.score; this.onHighScore?.(this.highScore) }
  }
  private gameOver() { this.phase = 'over'; this.piece = null; this.revision++; this.onEvent?.('over') }
  private lock() {
    if (!this.piece) return
    const blocks = cells(this.piece)
    if (blocks.some(block => block.y < 0)) { this.gameOver(); return }
    for (const { x, y } of blocks) this.board[y]![x] = 1
    this.piece = null; this.revision++; this.onEvent?.('lock')
    this.clearing = this.board.flatMap((row, y) => row.every(Boolean) ? [y] : [])
    if (this.clearing.length) { this.phase = 'clearing'; this.clearTime = 0; this.onEvent?.('line') }
    else this.spawn()
  }
  update(delta: number) {
    const dt = Math.min(Math.max(delta, 0), .25)
    if (this.phase === 'clearing') {
      this.clearTime += dt
      if (this.clearTime >= .20) {
        const count = this.clearing.length, cleared = new Set(this.clearing)
        this.board = this.board.filter((_, y) => !cleared.has(y))
        while (this.board.length < ROWS) this.board.unshift(Array<number>(COLUMNS).fill(0))
        this.addScore([0,100,300,500,800][count]! * this.level); this.lines += count
        this.clearing = []; this.phase = 'playing'; this.spawn(); this.revision++
      }
      return
    }
    if (this.phase !== 'playing' || !this.piece) return
    this.fallTime += dt
    while (this.fallTime >= this.fallInterval && this.piece) {
      this.fallTime -= this.fallInterval
      if (this.fits({ ...this.piece, y: this.piece.y + 1 })) { this.piece.y++; this.revision++ }
      else { this.fallTime = 0; break }
    }
    if (this.grounded()) { this.lockTime += dt; if (this.lockTime >= .45) this.lock() }
    else this.lockTime = 0
  }
}
