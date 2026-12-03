import { seeded } from './simulation.ts'
import type { CottonSimulation,Vec,Fiber } from './simulation.ts'
export const PALETTES=[
  {name:'핑크',label:'Rose pink',base:'#f4b9d1',shadow:'#cc7ba5',light:'#fff0f6'},
  {name:'라벤더',label:'Lavender',base:'#cbbcec',shadow:'#9b85c5',light:'#f3edff'},
  {name:'민트',label:'Soft mint',base:'#b5dfcf',shadow:'#79b5a4',light:'#effff8'},
]
type Strand={color:number;points:Vec[];alpha:number;width:number}
export class CottonRenderer {
  readonly canvas=document.createElement('canvas')
  private context:CanvasRenderingContext2D
  private sprites:HTMLCanvasElement[]=[]
  private strands=new Map<number,Strand>()
  private observer:ResizeObserver
  private host:HTMLElement
  private width=0
  private height=0
  markers=true
  guides=true
  constructor(host:HTMLElement){
    this.host=host;this.context=this.canvas.getContext('2d')!;this.canvas.setAttribute('aria-label','손가락으로 감고 늘리는 솜사탕');host.append(this.canvas)
    this.sprites=PALETTES.map((_,index)=>this.fluff(index))
    this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(host);this.resize()
  }
  resize(){
    this.width=this.host.clientWidth;this.height=this.host.clientHeight
    const dpr=Math.min(devicePixelRatio||1,1.75)
    this.canvas.width=Math.round(this.width*dpr);this.canvas.height=Math.round(this.height*dpr);this.context.setTransform(dpr,0,0,dpr,0,0)
  }
  /** Fine individual curves, not a scaled photograph: every deposited strand has its own geometry. */
  private strand(fiber:Fiber):Strand{
    const saved=this.strands.get(fiber.seed);if(saved)return saved
    const rand=seeded(fiber.seed*7919),latitude=(rand()-.5)*1.85,spread=Math.sqrt(1-Math.min(.98,latitude*latitude)),phase=rand()*6.28,tilt=(rand()-.5)*1.4,loop=2.6+rand()*6.5
    const points:Vec[]=[]
    for(let step=0;step<=30;step++){
      const t=step/30,theta=phase+t*loop,rough=1+Math.sin(theta*6+phase)*.035+(rand()-.5)*.045
      const x=Math.sin(theta)*spread*rough,y=latitude+Math.cos(theta)*.055+(t-.5)*.07,z=Math.cos(theta)*spread
      points.push({x:x*Math.cos(tilt)-y*Math.sin(tilt)*.65,y:y*Math.cos(tilt)+x*Math.sin(tilt)*.65+z*.05})
    }
    const result={color:fiber.color,points,alpha:.12+rand()*.31,width:.25+rand()*.45};this.strands.set(fiber.seed,result);return result
  }
  private fluff(color:number){
    const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;const ctx=canvas.getContext('2d')!,palette=PALETTES[color]!,rand=seeded(507+color)
    const fog=ctx.createRadialGradient(119,112,5,128,128,105);fog.addColorStop(0,palette.light+'c0');fog.addColorStop(.36,palette.base+'93');fog.addColorStop(.75,palette.base+'42');fog.addColorStop(1,palette.base+'00');ctx.fillStyle=fog;ctx.fillRect(0,0,256,256)
    for(let i=0;i<1300;i++){
      const angle=rand()*Math.PI*2,radius=Math.sqrt(rand())*100,x=128+Math.cos(angle)*radius,y=128+Math.sin(angle)*radius
      ctx.strokeStyle=(i%3===0?palette.light:palette.base)+(Math.round(8+(1-radius/110)*36)).toString(16).padStart(2,'0');ctx.lineWidth=.25+rand()*.45
      ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x-12-rand()*14,y-9,x+15,y-18,x+12+rand()*20,y-3);ctx.stroke()
    }
    return canvas
  }
  render(model:CottonSimulation,time:number){
    const ctx=this.context,w=this.width,h=this.height;if(!w||!h)return
    ctx.clearRect(0,0,w,h);ctx.lineCap='round';ctx.lineJoin='round'
    const unit=h,anchor=model.anchor,radius=model.radius,center=model.center
    // The paper stick stays rooted while its soft head reacts to the hands.
    ctx.save();ctx.translate(anchor.x*unit,.77*unit);ctx.rotate((center.x-anchor.x)*.18)
    ctx.shadowColor='#32243b35';ctx.shadowBlur=12;ctx.shadowOffsetY=5
    const stick=ctx.createLinearGradient(-4,0,5,0);stick.addColorStop(0,'#b19a76');stick.addColorStop(.28,'#fff7de');stick.addColorStop(.65,'#e9d6af');stick.addColorStop(1,'#b7a17d')
    ctx.fillStyle=stick;ctx.beginPath();ctx.roundRect(-3.6,-.31*unit,7.2,.31*unit,3);ctx.fill();ctx.restore()
    if(this.guides&&!model.finished&&model.fullness<.07){
      ctx.save();ctx.translate(anchor.x*unit,anchor.y*unit);ctx.strokeStyle='#ffffff83';ctx.lineWidth=1;ctx.setLineDash([2,8]);ctx.beginPath();ctx.ellipse(0,0,.115*unit,.115*unit,0,0,Math.PI*2);ctx.stroke();ctx.setLineDash([])
      const angle=time*.0006;ctx.fillStyle=PALETTES[model.color]!.base;ctx.beginPath();ctx.arc(Math.cos(angle)*.115*unit,Math.sin(angle)*.115*unit,3,0,6.28);ctx.fill();ctx.restore()
    }
    for(const [id,trail] of model.trails){
      if(trail.length<2)continue
      ctx.save();ctx.strokeStyle=PALETTES[model.color]!.light;ctx.lineWidth=.65;ctx.globalAlpha=.32;ctx.beginPath();trail.forEach((p,i)=>{if(i===0)ctx.moveTo(p.x*unit,p.y*unit);else ctx.lineTo(p.x*unit,p.y*unit)});ctx.stroke()
      const last=trail.at(-1)!
      if(model.winding.has(id)){
        ctx.globalAlpha=.65;ctx.strokeStyle=PALETTES[model.color]!.base;ctx.beginPath();ctx.moveTo(last.x*unit,last.y*unit);ctx.bezierCurveTo(last.x*unit,last.y*unit+50,center.x*unit+radius.x*unit,center.y*unit-35,center.x*unit,center.y*unit+radius.y*unit*.5);ctx.stroke()
      }
      ctx.restore()
    }
    if(model.fibers.length){
      // Many independently positioned fiber puffs soften the spaces between wound strands.
      const puffCount=64
      for(let i=0;i<puffCount;i++){
        const rand=seeded(1181+i*391),angle=rand()*6.28,r=Math.sqrt(rand())*.76
        const local={x:Math.cos(angle)*radius.x*r,y:Math.sin(angle)*radius.y*r},p=model.deform(local)
        const color=model.fibers[Math.min(model.fibers.length-1,Math.floor(i/puffCount*model.fibers.length))]!.color
        const sx=radius.x*unit*(.95+rand()*.65),sy=radius.y*unit*(.8+rand()*.6)
        ctx.save();ctx.globalAlpha=(.24+Math.min(1,model.fibers.length/350)*.35)/Math.max(1,model.stretching*.38);ctx.translate(p.x*unit,p.y*unit);ctx.rotate(model.rotation+(rand()-.5)*.5);ctx.drawImage(this.sprites[color]!, -sx/2,-sy/2,sx,sy);ctx.restore()
      }
      const activeSeeds=new Set<number>()
      const batches=new Map<string,{path:Path2D;color:string;alpha:number;width:number}>()
      for(const fiber of model.fibers){
        activeSeeds.add(fiber.seed);const strand=this.strand(fiber),palette=PALETTES[strand.color]!,points=strand.points,count=Math.max(2,Math.ceil(points.length*Math.min(1,fiber.age)))
        const color=fiber.seed%4===0?palette.shadow:fiber.seed%3===0?palette.light:palette.base,key=`${color}-${Math.round(strand.alpha*5)}-${Math.round(fiber.age*3)}`
        let batch=batches.get(key)
        if(!batch){batch={path:new Path2D(),color,alpha:strand.alpha*Math.min(1,fiber.age*3),width:strand.width};batches.set(key,batch)}
        for(let i=0;i<count;i++){
          const point=points[i]!,breath=1+Math.sin(time*.0015+fiber.seed)*.004,local={x:point.x*radius.x*breath,y:point.y*radius.y*breath},p=model.deform(local)
          if(i===0)batch.path.moveTo(p.x*unit,p.y*unit);else batch.path.lineTo(p.x*unit,p.y*unit)
        }
      }
      // Batch similarly colored strands: thousands of separate strokes stall software/mobile canvases.
      for(const batch of batches.values()){ctx.strokeStyle=batch.color;ctx.globalAlpha=batch.alpha;ctx.lineWidth=batch.width;ctx.stroke(batch.path)}
      ctx.globalAlpha=1
      for(const seed of this.strands.keys())if(!activeSeeds.has(seed))this.strands.delete(seed)
      // Long fine bridges make the thinning neck visible while two hands pull apart.
      if(model.grabs.size===2&&model.stretching>1.12){
        const grabs=[...model.grabs.values()].sort((a,b)=>a.point.x-b.point.x),a=grabs[0]!.point,b=grabs[1]!.point
        for(let i=0;i<42;i++){
          const rand=seeded(i+37),dy=(rand()-.5)*radius.y*.6,sag=.008+rand()*.035
          ctx.strokeStyle=PALETTES[model.color]![i%3===0?'light':'base'];ctx.globalAlpha=.12+rand()*.2;ctx.lineWidth=.25+rand()*.5
          ctx.beginPath();ctx.moveTo(a.x*unit,(a.y+dy)*unit);ctx.bezierCurveTo((a.x+(b.x-a.x)*.32)*unit,(a.y+dy+sag)*unit,(a.x+(b.x-a.x)*.68)*unit,(b.y+dy+sag)*unit,b.x*unit,(b.y+dy)*unit);ctx.stroke()
        }
        ctx.globalAlpha=1
      }
    }else this.strands.clear()
    for(const flake of model.flakes){
      const size=flake.size*unit;ctx.save();ctx.globalAlpha=Math.min(1,flake.life*.7)*.8;ctx.translate(flake.x*unit,flake.y*unit);ctx.rotate(flake.angle);ctx.drawImage(this.sprites[flake.color]!, -size,-size,size*2,size*2);ctx.restore()
    }
    if(this.markers)for(const hand of model.hands){
      for(let i=0;i<hand.tips.length;i++){
        const tip=hand.tips[i]!;ctx.beginPath();ctx.arc(tip.x*unit,tip.y*unit,i===1?4:2,0,6.28);ctx.fillStyle='#ffffff9c';ctx.fill();ctx.strokeStyle='#b68ca96e';ctx.lineWidth=.8;ctx.stroke()
      }
      if(model.grabs.has(hand.id)){
        const p=model.grabs.get(hand.id)!.point;ctx.strokeStyle=PALETTES[model.color]!.base;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(p.x*unit,p.y*unit,10,0,6.28);ctx.stroke()
      }
    }
  }
  dispose(){this.observer.disconnect();this.strands.clear();this.canvas.remove();this.sprites=[]}
}
