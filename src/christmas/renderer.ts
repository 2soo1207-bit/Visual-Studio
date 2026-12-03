import { clamp } from './tracking.ts'
import { SantaCostumes } from './costumes.ts'
import { SnowballRenderer } from './snowball-renderer.ts'
import { ChristmasTree } from './tree.ts'
import type { ChristmasMagic } from './model.ts'
import type { Face } from './tracking.ts'

function star(ctx:CanvasRenderingContext2D,x:number,y:number,r:number,color='#ffdf9c'){
  ctx.save();ctx.translate(x,y);ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,-r);ctx.quadraticCurveTo(r*.18,-r*.18,r,0);ctx.quadraticCurveTo(r*.18,r*.18,0,r);ctx.quadraticCurveTo(-r*.18,r*.18,-r,0);ctx.quadraticCurveTo(-r*.18,-r*.18,0,-r);ctx.fill();ctx.restore()
}
export class ChristmasRenderer {
  private ctx:CanvasRenderingContext2D;private costumes=new SantaCostumes();private snowballs=new SnowballRenderer();private tree=new ChristmasTree()
  private width=1;private height=1;private dpr=1;private hatReveal=0;private last=0
  canvas:HTMLCanvasElement
  constructor(canvas:HTMLCanvasElement){this.canvas=canvas;this.ctx=canvas.getContext('2d')!}
  resize(width:number,height:number){
    this.width=width;this.height=height;this.dpr=Math.min(devicePixelRatio||1,1.75);this.canvas.width=Math.round(width*this.dpr);this.canvas.height=Math.round(height*this.dpr);this.canvas.style.width=width+'px';this.canvas.style.height=height+'px'
  }
  private cover(ctx:CanvasRenderingContext2D,source:CanvasImageSource,vw:number,vh:number){
    const s=Math.max(this.width/vw,this.height/vh),w=vw*s,h=vh*s
    ctx.save();ctx.translate(this.width,0);ctx.scale(-1,1);ctx.drawImage(source,(this.width-w)/2,(this.height-h)/2,w,h);ctx.restore()
  }
  preload(){return Promise.all([this.costumes.preload(),this.tree.preload()])}
  get assetsReady(){return this.costumes.ready&&this.tree.ready}
  render(model:ChristmasMagic,video:HTMLVideoElement,time:number){
    const ctx=this.ctx,w=this.width,h=this.height,dt=Math.min(.15,(time-this.last)/1000);this.last=time
    ctx.setTransform(this.dpr,0,0,this.dpr,0,0);ctx.clearRect(0,0,w,h)
    // Keep the original camera untouched; segmentation only cuts the tree layer.
    const live=video.readyState>=2&&Boolean(video.srcObject)
    if(live)this.cover(ctx,video,video.videoWidth,video.videoHeight)
    else{ctx.fillStyle='#efeee8';ctx.fillRect(0,0,w,h)}
    if(live)this.tree.draw(ctx,model.tree,w,h,time,dt,model.snow.mask)
    this.snow(model,true)
    this.hatReveal+=(model.hat-this.hatReveal)*(1-Math.exp(-dt*8))
    if(model.face)this.santa(model,model.face,time)
    this.snow(model,false);this.hands(model,time);this.snowballs.draw(ctx,model.snowballs,h,time)
  }
  private snow(model:ChristmasMagic,rear:boolean){
    const ctx=this.ctx,h=this.height;ctx.save();ctx.scale(h,h)
    for(const f of model.snow.flakes){if(f.rear!==rear)continue;if(rear&&model.time-model.snow.mask.time<650&&model.snow.mask.sample(f.x,f.y)>.35)continue;ctx.fillStyle=f.rest?'#f8fcff':rear?'#d6e3f9a8':'#f4f9ffd9';ctx.beginPath();ctx.ellipse(f.x,f.y,f.radius*(f.rest?1.55:1),f.radius*(f.rest?.65:1),f.rest?Math.atan2(f.normal.x,-f.normal.y):0,0,Math.PI*2);ctx.fill();if(!rear&&!f.rest&&f.radius>.0037)star(ctx,f.x,f.y,f.radius*1.6,'#f0f7ff90')}
    ctx.restore()
  }
  private santa(model:ChristmasMagic,f:Face,time:number){
    const ctx=this.ctx,h=this.height,w=f.width*h
    this.costumes.draw(ctx,model,h,this.hatReveal)
    if(model.ho>0){ctx.save();ctx.globalAlpha=Math.min(1,model.ho*3);ctx.translate((f.mouth.x+f.width*.65)*h,(f.mouth.y-(1-model.ho)*.055)*h);ctx.rotate(-.12);ctx.font=`italic ${clamp(w*.09,14,24)}px Georgia`;ctx.fillStyle='#fff1bc';ctx.shadowColor='#18121c';ctx.shadowBlur=5;ctx.fillText('HO HO HO!',0,0);ctx.restore()}
    if(model.santaComplete&&model.snow.intensity>.2)for(let i=0;i<4;i++){const a=time*.0003+i*1.57;star(ctx,f.chin.x*h+Math.cos(a)*w*.85,(f.chin.y-f.height*.5)*h+Math.sin(a)*w,w*.015*(.6+Math.sin(time*.004+i)*.4))}
  }
  private hands(model:ChristmasMagic,time:number){
    const ctx=this.ctx,h=this.height
    for(const hand of model.hands){const p=hand.index;ctx.save();ctx.globalAlpha=.75;ctx.strokeStyle='#ffe5b0';ctx.lineWidth=1;ctx.beginPath();ctx.arc(p.x*h,p.y*h,hand.pinch<.4?7:4,0,Math.PI*2);ctx.stroke();star(ctx,p.x*h,p.y*h,3,'#fff6d8');if(hand.open){const palm=hand.palm;star(ctx,palm.x*h,palm.y*h,6+Math.sin(time*.005)*2,'#f4e0b4aa')}ctx.restore()}
  }
}
