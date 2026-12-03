import type { MinecraftAssets } from './assets.ts'
import type { MinecraftGame } from './model.ts'

export class MinecraftHud {
  private canvas:HTMLCanvasElement;private context:CanvasRenderingContext2D;private assets:MinecraftAssets;private selected=-1;private revision=-1
  constructor(canvas:HTMLCanvasElement,assets:MinecraftAssets){this.canvas=canvas;canvas.width=184;canvas.height=64;this.context=canvas.getContext('2d')!;this.context.imageSmoothingEnabled=false;this.assets=assets}
  draw(game:MinecraftGame){
    if(this.selected===game.selected&&this.revision===game.revision)return;this.selected=game.selected;this.revision=game.revision
    const ctx=this.context,{widgets,icons,sword}=this.assets;ctx.clearRect(0,0,this.canvas.width,this.canvas.height)
    for(let i=0;i<10;i++){
      ctx.drawImage(icons,16,0,9,9,1+i*8,20,9,9);ctx.drawImage(icons,52,0,9,9,1+i*8,20,9,9)
      ctx.drawImage(icons,34,9,9,9,1+i*8,10,9,9)
      ctx.drawImage(icons,16,27,9,9,174-i*8,20,9,9);ctx.drawImage(icons,52,27,9,9,174-i*8,20,9,9)
    }
    ctx.drawImage(icons,0,64,182,5,1,34,182,5)
    ctx.drawImage(widgets,0,0,182,22,1,41,182,22)
    ctx.drawImage(widgets,0,22,24,24,game.selected*20,40,24,24)
    ctx.drawImage(sword,0,0,16,16,4,44,16,16)
    if(game.armed){
      const label='Diamond Sword',advance=6,start=(184-label.length*advance)/2
      for(let i=0;i<label.length;i++){const code=label.charCodeAt(i);ctx.drawImage(this.assets.font,(code%16)*8,Math.floor(code/16)*8,8,8,start+i*advance,0,8,8)}
    }
  }
  crosshair(canvas:HTMLCanvasElement){canvas.width=15;canvas.height=15;canvas.getContext('2d')!.drawImage(this.assets.icons,0,0,15,15,0,0,15,15)}
}
