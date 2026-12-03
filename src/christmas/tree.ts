import type { PersonMask } from './snow.ts'
type Light={x:number;y:number;phase:number;speed:number;size:number}
const random=(n:number)=>{const x=Math.sin(n*79.37+12.1)*43758.5453;return x-Math.floor(x)}

/** A close-up photographic tree in the camera background, occluded by the person. */
export class ChristmasTree {
  private photo=new Image();private loading:Promise<void>|undefined
  private lights:Light[]=[]
  private glow=this.makeGlow();private reveal=0
  private layer=document.createElement('canvas');private silhouette=document.createElement('canvas');private maskVersion=-1
  ready=false
  preload(){
    if(this.loading)return this.loading
    this.loading=new Promise<void>((resolve,reject)=>{
      this.photo.onload=()=>{this.findLights();this.ready=true;resolve()}
      this.photo.onerror=()=>reject(new Error('Christmas tree image unavailable'))
      this.photo.src=import.meta.env.BASE_URL+'christmas/christmas-tree-cutout.png'
    }).catch(error=>{console.warn(error);this.loading=undefined})
    return this.loading
  }
  private makeGlow(){
    const canvas=document.createElement('canvas');canvas.width=96;canvas.height=96
    const ctx=canvas.getContext('2d')!,g=ctx.createRadialGradient(48,48,0,48,48,48)
    g.addColorStop(0,'#fffff4');g.addColorStop(.055,'#fff9e9f0');g.addColorStop(.16,'#ffda7e99');g.addColorStop(.4,'#ffba4d30');g.addColorStop(1,'#ffb33700')
    ctx.fillStyle=g;ctx.fillRect(0,0,96,96);return canvas
  }
  private findLights(){
    const canvas=document.createElement('canvas'),width=256,height=Math.round(256*this.photo.naturalHeight/this.photo.naturalWidth)
    canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d',{willReadFrequently:true})!;ctx.drawImage(this.photo,0,0,width,height)
    const pixels=ctx.getImageData(0,0,width,height).data,candidates:{x:number;y:number;brightness:number}[]=[]
    const brightness=(x:number,y:number)=>{const i=(y*width+x)*4;return pixels[i]!*.3+pixels[i+1]!*.59+pixels[i+2]!*.11}
    for(let y=2;y<height-2;y++)for(let x=2;x<width-2;x++){
      const i=(y*width+x)*4,light=brightness(x,y)
      if(pixels[i+3]!<160||light<220||pixels[i]!<pixels[i+2]!||pixels[i+1]!<165)continue
      if(light<brightness(x-1,y)||light<brightness(x+1,y)||light<brightness(x,y-1)||light<brightness(x,y+1))continue
      candidates.push({x:x/width,y:y/height,brightness:light})
    }
    candidates.sort((a,b)=>b.brightness-a.brightness)
    for(const point of candidates){
      if(this.lights.some(p=>Math.hypot(p.x-point.x,(p.y-point.y)*height/width)<.025))continue
      const n=this.lights.length;this.lights.push({x:point.x,y:point.y,phase:random(n)*6.28,speed:.001+random(n+100)*.002,size:.010+random(n+200)*.012})
      if(this.lights.length>=75)break
    }
  }
  private updateSilhouette(mask:PersonMask){
    if(this.maskVersion===mask.version)return
    this.maskVersion=mask.version
    this.silhouette.width=mask.width;this.silhouette.height=mask.height
    const ctx=this.silhouette.getContext('2d')!,image=ctx.createImageData(mask.width,mask.height)
    for(let i=0;i<mask.data.length;i++){
      // Preserve a solid foreground with soft hair/skin edges. Only the tree is
      // masked; the live camera itself is never replaced or tinted.
      const value=Math.max(0,Math.min(1,(mask.data[i]!-.12)/.66))
      image.data[i*4+3]=Math.round(value*value*(3-2*value)*255)
    }
    ctx.putImageData(image,0,0)
  }
  draw(target:CanvasRenderingContext2D,enabled:boolean,width:number,height:number,time:number,dt:number,mask:PersonMask){
    if(!enabled){this.reveal=0;return}
    // Wait for segmentation rather than briefly placing the tree over a face.
    if(!this.ready||!mask.width||time-mask.time>650)return
    this.reveal+=(1-this.reveal)*(1-Math.exp(-dt*5))
    const scale=Math.min(height*1.55/this.photo.naturalHeight,width*1.7/this.photo.naturalWidth)*(.98+.02*this.reveal)
    const pw=this.photo.naturalWidth*scale,ph=this.photo.naturalHeight*scale,left=width*.85-pw*.5,top=-height*.025
    if(this.layer.width!==target.canvas.width||this.layer.height!==target.canvas.height){this.layer.width=target.canvas.width;this.layer.height=target.canvas.height}
    const ctx=this.layer.getContext('2d')!
    ctx.setTransform(this.layer.width/width,0,0,this.layer.height/height,0,0);ctx.clearRect(0,0,width,height)
    ctx.save();ctx.globalAlpha=this.reveal;ctx.drawImage(this.photo,left,top,pw,ph)
    ctx.globalCompositeOperation='screen'
    for(const [i,light]of this.lights.entries()){
      const x=left+light.x*pw,y=top+light.y*ph,shimmer=.5+.5*Math.sin(time*light.speed+light.phase),size=Math.max(5,light.size*pw)
      ctx.globalAlpha=this.reveal*(.28+shimmer*.65);ctx.drawImage(this.glow,x-size,y-size,size*2,size*2)
      if(i%9===0){ctx.globalAlpha=this.reveal*shimmer**6*.7;ctx.strokeStyle='#fff8dd';ctx.lineWidth=.7;ctx.beginPath();ctx.moveTo(x-size*.35,y);ctx.lineTo(x+size*.35,y);ctx.moveTo(x,y-size*.35);ctx.lineTo(x,y+size*.35);ctx.stroke()}
    }
    ctx.restore()
    this.updateSilhouette(mask)
    const cover=Math.max(width/mask.videoAspect,height),mw=cover*mask.videoAspect,mh=cover
    ctx.save();ctx.globalCompositeOperation='destination-out';ctx.imageSmoothingEnabled=true
    if(mask.mirror){ctx.translate(width,0);ctx.scale(-1,1)}
    ctx.drawImage(this.silhouette,(width-mw)/2,(height-mh)/2,mw,mh);ctx.restore()
    target.drawImage(this.layer,0,0,width,height)
  }
}
