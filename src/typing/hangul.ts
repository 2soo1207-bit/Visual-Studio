const INITIALS = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ']
const VOWELS = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ']
const FINALS = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ']
const COMPOUNDS: Record<string, string[]> = {
  'ㄳ': ['ㄱ', 'ㅅ'], 'ㄵ': ['ㄴ', 'ㅈ'], 'ㄶ': ['ㄴ', 'ㅎ'], 'ㄺ': ['ㄹ', 'ㄱ'], 'ㄻ': ['ㄹ', 'ㅁ'], 'ㄼ': ['ㄹ', 'ㅂ'], 'ㄽ': ['ㄹ', 'ㅅ'], 'ㄾ': ['ㄹ', 'ㅌ'], 'ㄿ': ['ㄹ', 'ㅍ'], 'ㅀ': ['ㄹ', 'ㅎ'], 'ㅄ': ['ㅂ', 'ㅅ'],
  'ㅘ': ['ㅗ', 'ㅏ'], 'ㅙ': ['ㅗ', 'ㅐ'], 'ㅚ': ['ㅗ', 'ㅣ'], 'ㅝ': ['ㅜ', 'ㅓ'], 'ㅞ': ['ㅜ', 'ㅔ'], 'ㅟ': ['ㅜ', 'ㅣ'], 'ㅢ': ['ㅡ', 'ㅣ'],
}
function expand(jamo: string) { return COMPOUNDS[jamo] ?? [jamo] }
export function decompose(text: string): string[] {
  return [...text.normalize('NFC')].flatMap(character => {
    const code = character.charCodeAt(0) - 0xac00
    if (code >= 0 && code < 11172) return [INITIALS[Math.floor(code / 588)]!, ...expand(VOWELS[Math.floor(code / 28) % 21]!), ...(code % 28 ? expand(FINALS[code % 28]!) : [])]
    return expand(character)
  })
}
export const WORDS = [
  '하늘', '나비', '바다', '구름', '마음', '별빛', '초록', '바람', '모래', '달빛', '햇살', '소나무', '무지개', '고양이', '도토리', '민들레', '물방울', '비누', '우산', '산책', '여름', '겨울', '봄날', '가을', '자전거', '기차', '동그라미', '색연필', '사과', '포도', '복숭아', '딸기', '바나나', '수박', '아이스크림', '꽃잎', '나뭇잎', '숲속', '돌고래', '참새', '병아리', '다람쥐', '연못', '파도', '조약돌', '구슬', '보라', '노을', '편지', '책상', '연필', '창문', '풍선', '장갑', '고래', '안경', '선물', '나무', '조개', '눈사람', '오수', '짱구', '토끼', '느티나무', '구름다리', '강아지', '잠자리', '개나리', '새벽', '호수', '초승달', '아침', '저녁', '반딧불', '운동화', '종이배', '솜사탕', '별자리', '기린', '책가방',
]
export class WordDeck {
  private remaining: string[] = []
  private previous = ''
  private random: () => number
  constructor(random = Math.random) { this.random = random }
  next() {
    if (!this.remaining.length) {
      this.remaining = [...WORDS]
      for (let i = this.remaining.length - 1; i > 0; i--) { const j = Math.floor(this.random() * (i + 1)); [this.remaining[i], this.remaining[j]] = [this.remaining[j]!, this.remaining[i]!] }
      if (this.remaining[this.remaining.length - 1] === this.previous) [this.remaining[0], this.remaining[this.remaining.length - 1]] = [this.remaining[this.remaining.length - 1]!, this.remaining[0]!]
    }
    this.previous = this.remaining.pop()!
    return this.previous
  }
}
export type InputProgress = { valid: boolean; count: number; completed: string[] }
/** Keep consumed jamo until the IME commits, so its final syllable can recompose
 * across a word boundary without duplicating a completed word or losing a key. */
export class HangulWordInput {
  target: string
  count = 0
  private consumed: string[] = []
  private nextWord: () => string
  constructor(first: string, nextWord: () => string) { this.target = first; this.nextWord = nextWord }
  get steps() { return decompose(this.target) }
  get consumedCount() { return this.consumed.length }
  accept(text: string): InputProgress {
    const stream = decompose(text)
    const prefixValid = this.consumed.every((jamo, i) => stream[i] === jamo)
    const remaining = stream.slice(this.consumed.length), expected = this.steps
    if (!prefixValid || remaining.length > expected.length || remaining.some((jamo, i) => jamo !== expected[i])) return { valid: false, count: this.count, completed: [] }
    this.count = remaining.length
    if (this.count === expected.length) {
      const completed = this.target
      this.consumed.push(...expected); this.target = this.nextWord(); this.count = 0
      return { valid: true, count: 0, completed: [completed] }
    }
    return { valid: true, count: this.count, completed: [] }
  }
  /** Called only after compositionend; never rewrite a live composition. */
  commit(text: string) {
    const rest = decompose(text).slice(this.consumed.length).join('')
    this.consumed = []
    return rest
  }
  reset(first: string) { this.target = first; this.count = 0; this.consumed = [] }
}
