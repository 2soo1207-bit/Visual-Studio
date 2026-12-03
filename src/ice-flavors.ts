export const ICE_FLAVORS = {
  vanilla: { label: '바닐라', color: '#fff1d3', highlight: '#fffdf0', shadow: '#c7b696' },
  strawberry: { label: '딸기', color: '#f29ab7', highlight: '#ffe1ec', shadow: '#ad5678' },
  chocolate: { label: '초코', color: '#875137', highlight: '#c79878', shadow: '#43271e' },
  banana: { label: '바나나', color: '#f4ce49', highlight: '#fff0a1', shadow: '#b28928' },
} as const

export type IceFlavor = keyof typeof ICE_FLAVORS
