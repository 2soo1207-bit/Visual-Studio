import type { FoodKind } from './model.ts'

// Original, grid-drawn arcade sprites. The model's existing item keys, radii
// and point values stay unchanged; "jelly" is now a geometric bonus crystal.
export const SPRITES:Record<FoodKind,{rows:string[];colors:Record<string,string>}>= {
  dot:{rows:[
    '..YYY..',
    '.YWWWY.',
    'YWWYYYY',
    'YWYYYYY',
    'YYYYYYY',
    '.YYYYY.',
    '..YYY..',
  ],colors:{Y:'#ffe600',W:'#fffbc7'}},
  cherry:{rows:[
    '.........GG.....',
    '.......GGGGG....',
    '......GGG.......',
    '.....G..G.......',
    '....G...G.......',
    '...G....G.......',
    '..RRR...GRRR....',
    '.RRRRRR.RRRRRR..',
    'RRWWRRRRRRWWRRR.',
    'RRWRRRRRRRWRRRR.',
    'RRRRRRRRRRRRRRR.',
    '.RRRRRRDRRRRRRD.',
    '..RRRDD.RRRDDD..',
    '...DDD...DDD....',
    '................',
    '................',
  ],colors:{G:'#8fff2e',R:'#ff304f',D:'#a8153e',W:'#fff0e2'}},
  jelly:{rows:[
    '.......C.......',
    '......CWC......',
    '.....CWWCC.....',
    '....CWWWCCC....',
    '...CWWWWCCCC...',
    '..CWWWWWMCCCC..',
    '.CCCCCCCMMMMCC.',
    'CCCCCCCCMMMMMCC',
    '.CCCCCCMMMMMCC.',
    '..CCCCCMMMMCC..',
    '...CCCCMMMCC...',
    '....CCCMMCC....',
    '.....CCMCC.....',
    '......CCC......',
    '.......C.......',
  ],colors:{C:'#00deff',W:'#c7ffff',M:'#5966ff'}},
  ghost:{rows:[
    '.....RRRRRR.....',
    '...RRRRRRRRRR...',
    '..RRRRRRRRRRRR..',
    '.RRRDDDDDDDDRRR.',
    '.RRDDDDDDDDDDRR.',
    'RRRDDDDDDDDDDRRR',
    'RRDDWWDDDDWWDDRR',
    'RRDDWWWDDWWWDDRR',
    'RRDDDDDDDDDDDDRR',
    'RRRRDDDDDDDDRRRR',
    '.RRRRDDDDDDRRRR.',
    '.RRRRRRRRRRRRRR.',
    '.RRR.RRRRRR.RRR.',
    '.RR...RRRR...RR.',
    '.R....RRRR....R.',
    '.......RR.......',
  ],colors:{R:'#ff3558',D:'#45112f',W:'#c9faff'}},
}
export function spriteSvg(kind:FoodKind){
  const sprite=SPRITES[kind],width=Math.max(...sprite.rows.map(row=>row.length)),height=sprite.rows.length
  let pixels=''
  sprite.rows.forEach((row,y)=>[...row].forEach((pixel,x)=>{const fill=sprite.colors[pixel];if(fill)pixels+=`<rect x="${x}" y="${y}" width="1" height="1" fill="${fill}"/>`}))
  return`<svg viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges" aria-hidden="true">${pixels}</svg>`
}
export function createSprite(kind:FoodKind){
  const sprite=SPRITES[kind],canvas=document.createElement('canvas');canvas.width=Math.max(...sprite.rows.map(row=>row.length));canvas.height=sprite.rows.length
  const ctx=canvas.getContext('2d')!
  sprite.rows.forEach((row,y)=>[...row].forEach((pixel,x)=>{const color=sprite.colors[pixel];if(color){ctx.fillStyle=color;ctx.fillRect(x,y,1,1)}}))
  return canvas
}
