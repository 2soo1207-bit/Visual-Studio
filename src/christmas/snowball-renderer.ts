import { clamp } from './tracking.ts'
import type { SnowballField } from './snowball.ts'

const rand=(i:number)=>{const n=Math.sin(i*127.1+131.7)*43758.5453;return n-Math.floor(n)}
export class SnowballRenderer {
  private balls:HTMLCanvasElement[]=[];private splats=new Map<number,HTMLCanvasElement>()
  private texture(seed:number,splat:boolean){
    const canvas=document.createElement('canvas');canvas.width=384;canvas.height=384;const ctx=canvas.getContext('2d')!,center=192,radius=splat?126:145
    const path=new Path2D(),points=Array.from({length:splat?21:32},(_,i)=>{const a=i/(splat?21:32)*Math.PI*2,r=radius*(splat?.72+rand(i+seed*53)*.55:.94+rand(i+seed*13)*.09);return{x:center+Math.cos(a)*r,y:center+Math.sin(a)*r}})
    const first=points[0]!,last=points.at(-1)!;path.moveTo((first.x+last.x)/2,(first.y+last.y)/2)
    for(let i=0;i<points.length;i++){const a=points[i]!,b=points[(i+1)%points.length]!;path.quadraticCurveTo(a.x,a.y,(a.x+b.x)/2,(a.y+b.y)/2)}path.closePath()
    ctx.shadowColor=splat?'#8fa9b44d':'#8c9ea74d';ctx.shadowBlur=splat?8:5;ctx.shadowOffsetY=3
    const fill=ctx.createRadialGradient(center-50,center-60,10,center+25,center+30,190);fill.addColorStop(0,'#ffffff');fill.addColorStop(.5,'#f3f8f9');fill.addColorStop(1,'#bdcfd7');ctx.fillStyle=fill;ctx.fill(path);ctx.shadowBlur=0;ctx.shadowOffsetY=0
    ctx.save();ctx.clip(path)
    for(let i=0;i<1400;i++){const x=rand(i+seed*701)*384,y=rand(i+seed*607)*384,r=.3+rand(i+seed*503)*2;ctx.fillStyle=i%4?'#ffffff8f':'#8299a938';ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()}
    for(let i=0;i<20;i++){const x=80+rand(i+seed*37)*220,y=80+rand(i+seed*71)*220,r=8+rand(i+seed*97)*22;const g=ctx.createRadialGradient(x-r*.3,y-r*.4,0,x,y,r);g.addColorStop(0,'#ffffff80');g.addColorStop(1,'#d8e4e900');ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,6.28);ctx.fill()}ctx.restore()
    if(splat)for(let i=0;i<18;i++){const a=rand(i+seed*31)*6.28,d=radius*(1+rand(i+seed*47)*.37),r=1+rand(i+seed*19)*6;ctx.fillStyle='#faffffdf';ctx.beginPath();ctx.arc(center+Math.cos(a)*d,center+Math.sin(a)*d,r,0,6.28);ctx.fill()}
    return canvas
  }
  draw(ctx:CanvasRenderingContext2D,field:SnowballField,height:number,time:number){
    if(!this.balls.length)this.balls=[this.texture(1,false),this.texture(2,false)]
    const sprite=(x:number,y:number,r:number,seed:number,rotation=0)=>{ctx.save();ctx.translate(x*height,y*height);ctx.rotate(rotation);ctx.drawImage(this.balls[seed%2]!,-r*height,-r*height,r*height*2,r*height*2);ctx.restore()}
    for(const grip of field.grips.values())if(grip.held)sprite(grip.point.x,grip.point.y,clamp(grip.size*.55,.024,.072),grip.id,Math.sin(time*.002)*.04)
    for(const ball of field.flights){const t=clamp(ball.age/ball.duration),ease=1-(1-t)**2,x=ball.start.x+(ball.target.x-ball.start.x)*ease,y=ball.start.y+(ball.target.y-ball.start.y)*ease;const r=ball.radius/(1-.79*t);sprite(x,y,r,ball.seed,t*.5)}
    const active=new Set(field.splats.map(s=>s.seed));for(const seed of this.splats.keys())if(!active.has(seed))this.splats.delete(seed)
    for(const splat of field.splats){
      let image=this.splats.get(splat.seed);if(!image){image=this.texture(splat.seed,true);this.splats.set(splat.seed,image)}
      ctx.save();ctx.globalAlpha=clamp((6.5-splat.age)/1.9)*.96;ctx.translate(splat.point.x*height,splat.point.y*height);ctx.rotate(splat.rotation);const radius=splat.radius*height,melting=clamp((splat.age-1)/4)
      ctx.drawImage(image,-radius,-radius,radius*2,radius*2*(1+melting*.16))
      ctx.strokeStyle='#f7fcffe0';ctx.lineCap='round';for(let i=0;i<4;i++){const x=(rand(i+splat.seed*17)-.5)*radius,y=radius*(.43+rand(i+splat.seed*23)*.25);ctx.lineWidth=2+rand(i+splat.seed*11)*5;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y+melting*radius*(.12+rand(i+splat.seed*41)*.4));ctx.stroke()}ctx.restore()
    }
    for(const dust of field.dust){ctx.globalAlpha=clamp((dust.life-dust.age)/.35)*.9;ctx.fillStyle=dust.seed%3?'#ffffff':'#dcecf3';ctx.beginPath();ctx.ellipse(dust.x*height,dust.y*height,dust.radius*height,dust.radius*height*.7,dust.seed+dust.age*3,0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1
  }
}
