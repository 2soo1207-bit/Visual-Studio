export type Category = 'Flowers' | 'Branches' | 'Leaves' | 'Grasses' | 'Accents'
export type Botanical = { id: string; name: string; category: Category; color: string; length: number; form: string }
export const BOTANICALS: Botanical[] = [
  { id: 'anthurium', name: '안스리움', category: 'Flowers', color: '#c38b8d', length: 3.2, form: 'anthurium' },
  { id: 'calla', name: '버건디 카라', category: 'Flowers', color: '#643142', length: 4, form: 'calla' },
  { id: 'white-calla', name: '화이트 카라', category: 'Flowers', color: '#f0ecda', length: 3.6, form: 'calla' },
  { id: 'tulip', name: '튤립', category: 'Flowers', color: '#ce797e', length: 2.8, form: 'tulip' },
  { id: 'orchid', name: '호접란', category: 'Flowers', color: '#eee9e3', length: 3.7, form: 'orchid' },
  { id: 'sweetpea', name: '스위트피', category: 'Flowers', color: '#c48ba9', length: 4.5, form: 'sweetpea' },
  { id: 'lily', name: '백합', category: 'Flowers', color: '#f0e5d3', length: 3.7, form: 'lily' },
  { id: 'iris', name: '아이리스', category: 'Flowers', color: '#767193', length: 3.4, form: 'iris' },
  { id: 'chrysanthemum', name: '국화', category: 'Flowers', color: '#e3dcca', length: 2.6, form: 'chrysanthemum' },
  { id: 'dahlia', name: '달리아', category: 'Flowers', color: '#b65c70', length: 2.5, form: 'dahlia' },
  { id: 'rose', name: '장미', category: 'Flowers', color: '#c19286', length: 3, form: 'rose' },
  { id: 'gerbera', name: '거베라', category: 'Flowers', color: '#e6d9ba', length: 2.8, form: 'gerbera' },
  { id: 'plum', name: '매화 가지', category: 'Branches', color: '#d0a2a3', length: 4.6, form: 'plum' },
  { id: 'willow', name: '버들', category: 'Branches', color: '#c1b8a3', length: 4.7, form: 'willow' },
  { id: 'curly', name: '곡선 가지', category: 'Branches', color: '#655346', length: 4.8, form: 'curly' },
  { id: 'pine', name: '소나무', category: 'Branches', color: '#3c5b32', length: 3.9, form: 'pine' },
  { id: 'monstera', name: '몬스테라', category: 'Leaves', color: '#36533d', length: 2.3, form: 'monstera' },
  { id: 'palm', name: '야자 잎', category: 'Leaves', color: '#54723e', length: 3.7, form: 'palm' },
  { id: 'fern', name: '아스파라거스 펀', category: 'Leaves', color: '#688151', length: 3.4, form: 'fern' },
  { id: 'aspidistra', name: '엽란', category: 'Leaves', color: '#3b573a', length: 2.5, form: 'aspidistra' },
  { id: 'silvergrass', name: '억새', category: 'Grasses', color: '#c4b596', length: 4.6, form: 'silvergrass' },
  { id: 'reed', name: '갈대', category: 'Grasses', color: '#ab9879', length: 4.2, form: 'reed' },
  { id: 'beargrass', name: '베어그라스', category: 'Grasses', color: '#667447', length: 4.1, form: 'beargrass' },
  { id: 'berries', name: '남천 열매', category: 'Accents', color: '#ae4f38', length: 2.7, form: 'berries' },
  { id: 'buds', name: '꽃봉오리', category: 'Accents', color: '#96a35e', length: 3.5, form: 'buds' },
  { id: 'wildflower', name: '작은 야생화', category: 'Accents', color: '#e9e2d5', length: 2.9, form: 'wildflower' },
]
export const VESSELS = [
  { id: 'suiban', name: '흑유 수반', material: '유광 세라믹', height: .46 },
  { id: 'kenzan', name: '켄잔', material: '황동 · 침봉', height: .18 },
  { id: 'tall', name: '슬림 베이스', material: '웜 화이트 도자기', height: 1.55 },
  { id: 'sculpture', name: '크레센트', material: '비대칭 흑유', height: .65 },
  { id: 'ceramic', name: '세라믹 볼', material: '매트 아이보리', height: .68 },
  { id: 'glass', name: '글라스 수반', material: '투명 유리', height: .53 },
  { id: 'traditional', name: '전통 화기', material: '청자 · 크랙 유약', height: 1.05 },
  { id: 'object', name: '링 오브제', material: '샌드 스톤', height: 1.35 },
] as const
export const BACKGROUNDS = [
  { id: 'white', name: 'Off White', color: '#f1f0ea' },
  { id: 'gray', name: 'Warm Gray', color: '#cfccc5' },
  { id: 'charcoal', name: 'Charcoal', color: '#363936' },
  { id: 'beige', name: 'Soft Beige', color: '#e3d7c3' },
] as const
export type Stem = { id: string; botanical: string; x: number; y: number; depth: number; angle: number; turn: number; length: number; size: number; bend: number; seed: number }
export type Arrangement = { stems: Stem[]; vessel: string; background: string }
export const copy = <T>(value: T): T => structuredClone(value)
let serial = 0
export function newStem(botanical: string, overrides: Partial<Stem> = {}): Stem {
  return { id: `stem-${Date.now()}-${++serial}`, botanical, x: -.32, y: 0, depth: 0, angle: 0, turn: 0, length: 1, size: 1, bend: .12, seed: Math.random(), ...overrides }
}
export function initialArrangement(): Arrangement {
  return { vessel: 'suiban', background: 'beige', stems: [
    newStem('sweetpea', { angle: -12, bend: -.22, length: 1.13, depth: -.12, size: .83 }),
    newStem('calla', { angle: 19, bend: .22, length: .92, depth: -.05, size: .86 }),
    newStem('anthurium', { angle: 27, length: .71, bend: .23, depth: .12, size: .87 }),
    newStem('tulip', { angle: -54, length: .82, bend: -.18, depth: .22, size: .9 }),
    newStem('tulip', { angle: -14, length: .73, bend: .1, depth: .3, size: .83 }),
    newStem('beargrass', { angle: 8, bend: .85, length: .82, depth: -.2 }),
  ] }
}
export function randomArrangement(previous: Arrangement): Arrangement {
  const themes = [['sweetpea', 'tulip', 'anthurium', 'beargrass'], ['curly', 'white-calla', 'chrysanthemum', 'aspidistra'], ['willow', 'gerbera', 'berries', 'fern'], ['pine', 'orchid', 'white-calla', 'beargrass'], ['plum', 'iris', 'rose', 'silvergrass']]
  const theme = themes[Math.floor(Math.random() * themes.length)]!
  const direction = Math.random() > .5 ? 1 : -1
  const stems = [
    newStem(theme[0]!, { angle: direction * (8 + Math.random() * 10), length: 1.04, bend: direction * .26, depth: -.25, size: .84 }),
    newStem(theme[1]!, { angle: -direction * 23, length: .84, bend: -.15 * direction, depth: 0, size: 1.05 }),
    newStem(theme[2]!, { angle: direction * 44, length: .66, bend: .12 * direction, depth: .22, size: .9 }),
    newStem(theme[1]!, { angle: direction * 8, length: .53, bend: .08, depth: .36, size: .78 }),
    newStem(theme[3]!, { angle: -direction * 42, length: .68, bend: -.38 * direction, depth: -.16, size: .8 }),
  ]
  return { ...previous, stems }
}
export class ArrangementHistory {
  public current: Arrangement
  private past: Arrangement[] = []
  private future: Arrangement[] = []
  constructor(current: Arrangement) { this.current = current }
  get canUndo() { return this.past.length > 0 }
  get canRedo() { return this.future.length > 0 }
  commit(before: Arrangement) {
    if (JSON.stringify(before) === JSON.stringify(this.current)) return
    this.past.push(copy(before)); if (this.past.length > 60) this.past.shift()
    this.future = []
  }
  undo() { if (!this.canUndo) return; this.future.push(copy(this.current)); this.current = this.past.pop()! }
  redo() { if (!this.canRedo) return; this.past.push(copy(this.current)); this.current = this.future.pop()! }
}
