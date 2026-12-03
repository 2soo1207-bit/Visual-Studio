import { CLOSE_RATIO,OPEN_RATIO } from './tracking.ts'
import { createSprite } from './graphics.ts'
import type { HumanPacmanGame,Food,FoodKind,Pop } from './model.ts'

const TAU=Math.PI*2
export class PacmanRenderer {
  private canvas:HTMLCanvasElement;private ctx:CanvasRenderingContext2D;private width=1;private height=1
  private sprites:Record<FoodKind,HTMLCanvasElement>
  constructor(canvas:HTMLCanvasElement){this.canvas=canvas;this.ctx=canvas.getContext('2d')!;this.sprites={dot:createSprite('dot'),cherry:createSprite('cherry'),jelly:createSprite('jelly'),ghost:createSprite('ghost')}}
  resize(width:number,height:number){this.width=width;this.height=height;const dpr=Math.min(devicePixelRatio||1,2);this.canvas.width=Math.round(width*dpr);this.canvas.height=Math.round(height*dpr);this.canvas.style.width=width+'px';this.canvas.style.height=height+'px';this.ctx.setTransform(dpr,0,0,dpr,0,0);this.ctx.imageSmoothingEnabled=false}
  render(game:HumanPacmanGame,time:number,debug:boolean){
    const ctx=this.ctx,h=this.height;ctx.clearRect(0,0,this.width,h)
    if(game.phase==='playing'){
      for(const food of game.foods){const scale=food.captured?Math.max(.16,1-(game.pending?.age??0)*3.8):1;this.food(food,time,scale)}
      for(const pop of game.pops)this.pop(pop)
    }
    if(debug&&game.mouth){
      const mouth=game.mouth;ctx.save();ctx.translate(mouth.x*h,mouth.y*h);ctx.rotate(mouth.angle);ctx.strokeStyle=mouth.open?'#ffe600':'#00deff';ctx.lineWidth=1.5;ctx.setLineDash([4,4]);ctx.beginPath();ctx.ellipse(0,0,mouth.rx*h,Math.max(2,mouth.ry*h),0,0,TAU);ctx.stroke();ctx.restore()
      ctx.save();ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.beginPath();mouth.lips.forEach((point,i)=>{if(i)ctx.lineTo(point.x*h,point.y*h);else ctx.moveTo(point.x*h,point.y*h)});ctx.closePath();ctx.stroke();ctx.fillStyle='#ffe600';ctx.fillRect(Math.round(mouth.x*h)-2,Math.round(mouth.y*h)-2,4,4);ctx.restore()
    }
  }
  private food(food:Food,time:number,scale:number){
    const ctx=this.ctx,h=this.height,sprite=this.sprites[food.kind]
    const pixel=Math.max(.12,Math.round(food.r*h*2/sprite.width))*scale,w=sprite.width*pixel,height=sprite.height*pixel
    ctx.save();ctx.translate(Math.round(food.x*h),Math.round(food.y*h));ctx.imageSmoothingEnabled=false
    ctx.shadowColor=food.kind==='ghost'?'#ff355888':food.kind==='dot'?'#ffe60066':'#00deff55';ctx.shadowBlur=5;ctx.shadowOffsetY=0
    ctx.drawImage(sprite,-w/2,-height/2,w,height)
    if(food.kind==='ghost'){
      // A two-frame tail alternation gives the enemy a digital gait without
      // elastic scaling, round cartoon eyes, or changing its collision shape.
      ctx.shadowBlur=0;ctx.fillStyle='#ff3558'
      const alternate=Math.floor(time/190+food.phase)%2
      for(const x of (alternate?[-5,4]:[-3,2]))ctx.fillRect(x*pixel,6*pixel,pixel*2,pixel)
    }
    ctx.restore()
  }
  private pop(pop:Pop){
    const duration=pop.bad?.44:.34;if(pop.age>duration)return
    const ctx=this.ctx,h=this.height,p=pop.age/duration,color=pop.bad?'#ff3558':'#ffe600',unit=Math.max(.7,h/800)
    ctx.save();ctx.translate(Math.round(pop.x*h),Math.round(pop.y*h));ctx.globalAlpha=Math.max(0,1-p);ctx.shadowColor=color;ctx.shadowBlur=6;ctx.fillStyle=color
    for(let i=0;i<8;i++){
      const angle=i/8*TAU,distance=(10+p*33)*unit,x=Math.round(Math.cos(angle)*distance/2)*2,y=Math.round(Math.sin(angle)*distance/2)*2,size=Math.max(2,Math.round((4-p*2)*unit))
      ctx.fillRect(x-size/2,y-size/2,size,size)
    }
    if(p<.55){const side=Math.round((13+p*30)*unit);ctx.strokeStyle=pop.bad?'#ff3558':'#00deff';ctx.lineWidth=1;ctx.strokeRect(-side,-side,side*2,side*2)}
    ctx.shadowBlur=0;ctx.globalAlpha=Math.min(1,(1-p)*2.3);ctx.textAlign='center';ctx.textBaseline='bottom';ctx.lineJoin='miter';ctx.lineWidth=4;ctx.strokeStyle='#030711'
    const y=-22-Math.floor(p*10)*2,label=(pop.value>0?'+':'')+pop.value
    ctx.font=`${Math.max(15,Math.round(h*.023))}px "HP Arcade", monospace`;ctx.strokeText(label,0,y);ctx.fillStyle=color;ctx.fillText(label,0,y)
    if(p<.75){ctx.font=`${Math.max(8,Math.round(h*.012))}px "HP Arcade", monospace`;ctx.fillStyle=pop.bad?'#ff3558':pop.combo>=4?'#00deff':'#f5f7ff';const message=pop.bad?'HIT!':pop.combo>=4?'PERFECT':'CHOMP!';ctx.strokeText(message,0,y-25);ctx.fillText(message,0,y-25)}
    ctx.restore()
  }
}
export function debugText(game:HumanPacmanGame){const mouth=game.mouth;return mouth?`${mouth.open?'OPEN':'CLOSED'} · ${mouth.ratio.toFixed(3)}\nOPEN ≥ ${OPEN_RATIO} / CLOSE ≤ ${CLOSE_RATIO}\nLIPS ${mouth.x.toFixed(3)}, ${mouth.y.toFixed(3)}${game.pending?'\n먹이 잡힘 · 입을 다물어 주세요':''}`:'NO FACE · PAUSED'}
