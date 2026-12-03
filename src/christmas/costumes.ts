import { clamp,distance } from './tracking.ts'
import type { ChristmasMagic } from './model.ts'

/** Photographic cutouts follow face anchors. A separate layer lets real fingers pass in front. */
export class SantaCostumes {
  private hat=new Image();private beard=new Image();private glasses=new Image()
  private layer=document.createElement('canvas');private loading:Promise<void>|undefined
  ready=false
  preload(){
    if(this.loading)return this.loading
    this.loading=Promise.all(([['santa-hat-photo.png',this.hat],['santa-beard-photo.png',this.beard],['santa-sunglasses-photo.png',this.glasses]] as const).map(([name,image])=>new Promise<void>((resolve,reject)=>{image.onload=()=>resolve();image.onerror=()=>reject(new Error('Santa costume: '+name));image.src=import.meta.env.BASE_URL+'christmas/'+name}))).then(()=>{this.ready=true}).catch(error=>{console.warn(error);this.loading=undefined})
    return this.loading
  }
  draw(target:CanvasRenderingContext2D,model:ChristmasMagic,height:number,hatReveal:number){
    const f=model.face;if(!f||!this.ready)return
    const dpr=target.canvas.height/height,width=target.canvas.width/dpr
    if(this.layer.width!==target.canvas.width||this.layer.height!==target.canvas.height){this.layer.width=target.canvas.width;this.layer.height=target.canvas.height}
    const ctx=this.layer.getContext('2d')!;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height)
    const w=f.width*height,yaw=clamp((f.nose.x-(f.left.x+f.right.x)/2)/f.width,-.28,.28)
    if(model.beard>.005){
      const image=this.beard,bw=w*1.14,scale=bw/image.naturalWidth,cut=Math.round(image.naturalHeight*.29),mouthY=image.naturalHeight*.235
      const topHeight=cut*scale,bottomHeight=(image.naturalHeight-cut)*scale*(.35+model.beard*.65)
      const sway=model.hands.reduce((sum,hand)=>sum+clamp(hand.index.x-f.chin.x,-.2,.2)*.025,0)
      ctx.save();ctx.translate(f.mouth.x*height,f.mouth.y*height);ctx.rotate(f.roll);ctx.transform(1,0,yaw*.12+sway,1,0,0);ctx.globalAlpha=clamp(model.beard*8)
      const y=-mouthY*scale
      ctx.drawImage(image,0,0,image.naturalWidth,cut,-bw*.5,y,bw,topHeight+.5)
      ctx.drawImage(image,0,cut,image.naturalWidth,image.naturalHeight-cut,-bw*.5,y+topHeight,bw,bottomHeight);ctx.restore()
    }
    if(hatReveal>.01){
      const image=this.hat,bw=w*1.78*hatReveal,bh=bw*image.naturalHeight/image.naturalWidth
      ctx.save();ctx.translate(f.top.x*height,(f.top.y+f.height*.16-(1-hatReveal)*.16)*height);ctx.rotate(f.roll);ctx.transform(1,0,yaw*.12,1,0,0);ctx.drawImage(image,-bw*.43,-bh*.82,bw,bh);ctx.restore()
    }
    if(model.glasses){
      const image=this.glasses,bw=Math.max(w*1.14,distance(f.eyeL,f.eyeR)*height/.46),bh=bw*image.naturalHeight/image.naturalWidth
      ctx.save();ctx.translate((f.eyeL.x+f.eyeR.x)*height*.5,(f.eyeL.y+f.eyeR.y)*height*.5);ctx.rotate(f.roll);ctx.transform(1,0,yaw*.08,1,0,0);ctx.drawImage(image,-bw*.5,-bh*.5,bw,bh);ctx.restore()
    }
    ctx.save();ctx.globalCompositeOperation='destination-out';ctx.fillStyle='#000';ctx.strokeStyle='#000';ctx.lineCap='round';ctx.lineJoin='round'
    for(const hand of model.hands){
      if(hand.points.length<21||Math.abs(hand.palm.x-f.chin.x)>f.width*1.2||hand.palm.y<f.top.y-f.width||hand.palm.y>f.chin.y+f.width*1.2)continue
      const p=(n:number)=>hand.points[n]!
      ctx.beginPath();for(const [i,n]of [0,5,9,13,17].entries()){const a=p(n);if(i)ctx.lineTo(a.x*height,a.y*height);else ctx.moveTo(a.x*height,a.y*height)}ctx.closePath();ctx.fill()
      ctx.lineWidth=hand.span*height*.23
      for(const finger of [[0,1,2,3,4],[5,6,7,8],[9,10,11,12],[13,14,15,16],[17,18,19,20]]){ctx.beginPath();finger.forEach((n,i)=>{const a=p(n);if(i)ctx.lineTo(a.x*height,a.y*height);else ctx.moveTo(a.x*height,a.y*height)});ctx.stroke()}
    }ctx.restore();target.drawImage(this.layer,0,0,width,height)
  }
}
