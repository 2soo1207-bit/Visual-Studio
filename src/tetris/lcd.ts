import { cells, matrix, COLUMNS, ROWS } from './model.ts'
import type { TetrisGame } from './model.ts'

const GLYPHS: Record<string, string[]> = {
 A:['01110','10001','10001','11111','10001','10001','10001'],B:['11110','10001','10001','11110','10001','10001','11110'],C:['01111','10000','10000','10000','10000','10000','01111'],
 D:['11110','10001','10001','10001','10001','10001','11110'],E:['11111','10000','10000','11110','10000','10000','11111'],F:['11111','10000','10000','11110','10000','10000','10000'],
 G:['01111','10000','10000','10111','10001','10001','01110'],H:['10001','10001','10001','11111','10001','10001','10001'],I:['11111','00100','00100','00100','00100','00100','11111'],
 J:['00111','00010','00010','00010','10010','10010','01100'],K:['10001','10010','10100','11000','10100','10010','10001'],L:['10000','10000','10000','10000','10000','10000','11111'],
 M:['10001','11011','10101','10101','10001','10001','10001'],N:['10001','11001','11001','10101','10011','10011','10001'],O:['01110','10001','10001','10001','10001','10001','01110'],
 P:['11110','10001','10001','11110','10000','10000','10000'],Q:['01110','10001','10001','10001','10101','10010','01101'],R:['11110','10001','10001','11110','10100','10010','10001'],
 S:['01111','10000','10000','01110','00001','00001','11110'],T:['11111','00100','00100','00100','00100','00100','00100'],U:['10001','10001','10001','10001','10001','10001','01110'],
 V:['10001','10001','10001','10001','10001','01010','00100'],W:['10001','10001','10001','10101','10101','11011','10001'],X:['10001','10001','01010','00100','01010','10001','10001'],
 Y:['10001','10001','01010','00100','00100','00100','00100'],Z:['11111','00001','00010','00100','01000','10000','11111'],
 '0':['01110','10001','10011','10101','11001','10001','01110'],'1':['00100','01100','00100','00100','00100','00100','01110'],'2':['01110','10001','00001','00010','00100','01000','11111'],
 '3':['11110','00001','00001','01110','00001','00001','11110'],'4':['00010','00110','01010','10010','11111','00010','00010'],'5':['11111','10000','10000','11110','00001','00001','11110'],
 '6':['01110','10000','10000','11110','10001','10001','01110'],'7':['11111','00001','00010','00100','01000','01000','01000'],'8':['01110','10001','10001','01110','10001','10001','01110'],
 '9':['01110','10001','10001','01111','00001','00001','01110'],'-':['00000','00000','00000','11111','00000','00000','00000'],
}
export function pixelText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size = 1, center = false) {
  if (center) x -= (text.length * 6 - 1) * size / 2
  for (const letter of text) {
    GLYPHS[letter]?.forEach((row, py) => [...row].forEach((on, px) => { if (on === '1') ctx.fillRect(x + px * size, y + py * size, size, size) }))
    x += 6 * size
  }
}
const INK = '#202d1d', CELL = 16, X = 15, Y = 43
export class LCDScreen {
  canvas = document.createElement('canvas')
  private ctx: CanvasRenderingContext2D
  private previous = ''
  private previousCells: {x:number;y:number}[] = []
  private trails: {x:number;y:number;time:number}[] = []
  constructor() { this.canvas.width = 672; this.canvas.height = 824; this.ctx = this.canvas.getContext('2d')! }
  draw(game: TetrisGame, seconds: number, sound: boolean) {
    const ctx = this.ctx; ctx.setTransform(2,0,0,2,0,0)
    ctx.fillStyle = '#a0aa8a'; ctx.fillRect(0,0,336,412)
    const active = game.piece ? cells(game.piece).filter(c => c.y >= 0) : []
    const signature = `${game.phase}:${active.map(c=>`${c.x},${c.y}`).join(';')}`
    if(signature!==this.previous){
      if(game.phase==='playing'&&this.previousCells.length)this.trails.push(...this.previousCells.map(c=>({...c,time:seconds})))
      else if(game.phase==='ready'||game.phase==='over')this.trails=[]
      this.previous=signature;this.previousCells=active
    }
    this.trails=this.trails.filter(t=>seconds-t.time<.12).slice(-72)
    ctx.fillStyle=INK;ctx.globalAlpha=.10;ctx.fillRect(X-3,Y-3,COLUMNS*CELL+6,1);ctx.fillRect(X-3,Y-3,1,ROWS*CELL+6);ctx.fillRect(X+160+2,Y-3,1,326);ctx.fillRect(X-3,Y+322,166,1)
    for(let y=0;y<ROWS;y++)for(let x=0;x<COLUMNS;x++){
      ctx.globalAlpha=.035;ctx.fillRect(X+x*CELL+1,Y+y*CELL+1,14,14)
      ctx.globalAlpha=.045;ctx.strokeStyle=INK;ctx.lineWidth=.7;ctx.strokeRect(X+x*CELL+2,Y+y*CELL+2,12,12)
    }
    for(const trail of this.trails){ctx.globalAlpha=.048*(1-(seconds-trail.time)/.12);ctx.fillRect(X+trail.x*CELL+1,Y+trail.y*CELL+1,14,14)}
    ctx.globalAlpha=1
    const block=(x:number,y:number)=>{
      ctx.fillStyle=INK;ctx.fillRect(X+x*CELL+1,Y+y*CELL+1,14,14)
      ctx.fillStyle='#849273';ctx.fillRect(X+x*CELL+3,Y+y*CELL+3,10,10)
      ctx.fillStyle=INK;ctx.fillRect(X+x*CELL+4,Y+y*CELL+4,8,8)
    }
    const blink=game.phase==='clearing'&&Math.floor(game.clearTime/.045)%2===0
    game.board.forEach((row,y)=>row.forEach((value,x)=>{if(value&&!(blink&&game.clearing.includes(y)))block(x,y)}))
    if(game.phase!=='over')active.forEach(c=>block(c.x,c.y))
    ctx.fillStyle=INK
    pixelText(ctx,'SCORE',203,35,1.7);pixelText(ctx,String(game.score).padStart(6,'0').slice(-7),203,56,1.9)
    pixelText(ctx,'HI-SCORE',203,91,1.45);pixelText(ctx,String(game.highScore).padStart(6,'0').slice(-7),203,112,1.9)
    pixelText(ctx,'LEVEL',203,156,1.7);pixelText(ctx,String(game.level).padStart(2,'0'),203,178,2.4)
    pixelText(ctx,'NEXT',203,225,1.7)
    ctx.globalAlpha=.28;ctx.strokeStyle=INK;ctx.lineWidth=1;ctx.strokeRect(201,246,99,84);ctx.globalAlpha=1
    const preview=matrix(game.next[0]!)
    const points: {x:number;y:number}[]=[];preview.forEach((row,y)=>row.forEach((on,x)=>{if(on)points.push({x,y})}))
    const minX=Math.min(...points.map(p=>p.x)),maxX=Math.max(...points.map(p=>p.x)),minY=Math.min(...points.map(p=>p.y)),maxY=Math.max(...points.map(p=>p.y))
    const ox=250-(maxX-minX+1)*15/2,oy=287-(maxY-minY+1)*15/2
    points.forEach(p=>{ctx.fillStyle=INK;ctx.fillRect(ox+(p.x-minX)*15+1,oy+(p.y-minY)*15+1,13,13);ctx.fillStyle='#849273';ctx.fillRect(ox+(p.x-minX)*15+3,oy+(p.y-minY)*15+3,9,9);ctx.fillStyle=INK;ctx.fillRect(ox+(p.x-minX)*15+4,oy+(p.y-minY)*15+4,7,7)})
    pixelText(ctx,'LINES',203,350,1.5);pixelText(ctx,String(game.lines).padStart(3,'0'),203,370,1.8)
    ctx.globalAlpha=.65;pixelText(ctx,sound?'SOUND ON':'SOUND OFF',17,388,1);ctx.globalAlpha=1
    if(game.phase==='ready'||game.phase==='paused'||game.phase==='over'){
      ctx.fillStyle='#a0aa8a';ctx.globalAlpha=.94;ctx.fillRect(20,162,150,72);ctx.globalAlpha=1;ctx.fillStyle=INK
      if(game.phase==='ready'){pixelText(ctx,'PRESS',95,175,2.6,true);pixelText(ctx,'START',95,205,2.6,true)}
      else if(game.phase==='paused')pixelText(ctx,'PAUSE',95,190,2.5,true)
      else{pixelText(ctx,'GAME',95,175,2.6,true);pixelText(ctx,'OVER',95,205,2.6,true)}
    }
  }
}
