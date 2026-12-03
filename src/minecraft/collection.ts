export const HITS_TO_COLLECT=5
export const COLLECTION_LIMIT=35
export interface TargetCutout {
  kind:'person'|'object';width:number;height:number;pixels:Uint8ClampedArray;mask:Float32Array
  bounds:{x:number;y:number;width:number;height:number};signature:number[];time:number
}
export interface CollectedItem {id:string;name:string;kind:'person'|'object';image:string;created:number}

/** Isolate the connected foreground under the crosshair, not every person or
 * object in the frame. Coordinates and pixels remain in raw, unmirrored video. */
export function cutoutAtCenter(data:Float32Array,width:number,height:number,pixels:Uint8ClampedArray,kind:TargetCutout['kind'],time:number):TargetCutout|undefined {
  if(data.length!==width*height||pixels.length!==width*height*4)return
  const cx=Math.floor(width/2),cy=Math.floor(height/2),seed=cy*width+cx
  if(data[seed]!<.55)return
  const mask=new Float32Array(data.length),queue=new Int32Array(data.length);queue[0]=seed;mask[seed]=1
  let head=0,tail=1,left=cx,right=cx,top=cy,bottom=cy
  const signature=Array<number>(24).fill(0)
  while(head<tail){
    const index=queue[head++]!,x=index%width,y=Math.floor(index/width)
    left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)
    for(let channel=0;channel<3;channel++)signature[channel*8+Math.min(7,pixels[index*4+channel]!>>5)]!++
    for(const next of [x>0?index-1:-1,x<width-1?index+1:-1,y>0?index-width:-1,y<height-1?index+width:-1]){
      if(next>=0&&!mask[next]&&data[next]!>=.5){mask[next]=1;queue[tail++]=next}
    }
  }
  const area=tail/(width*height)
  // A uniform wall/whole-frame background is not an inventory object.
  if(area<.004||(kind==='object'&&area>.90))return
  for(let i=0;i<signature.length;i++)signature[i]!/=tail*3
  for(let i=0;i<mask.length;i++)if(mask[i])mask[i]=Math.min(1,Math.max(0,(data[i]!-.35)/.4))
  return{kind,width,height,pixels,mask,bounds:{x:left,y:top,width:right-left+1,height:bottom-top+1},signature,time}
}

/** Short-term visual continuity, rather than carrying hit counts globally.
 * A target change, large jump or long gap starts a fresh five-hit sequence. */
export function sameTarget(a:TargetCutout,b:TargetCutout){
  if(a.kind!==b.kind||b.time-a.time>3000||b.time<a.time)return false
  let difference=0;for(let i=0;i<a.signature.length;i++)difference+=Math.abs(a.signature[i]!-b.signature[i]!)
  const box=(t:TargetCutout)=>({x:(t.bounds.x+t.bounds.width/2)/t.width,y:(t.bounds.y+t.bounds.height/2)/t.height,area:t.bounds.width*t.bounds.height/(t.width*t.height)})
  const x=box(a),y=box(b),ratio=x.area/y.area
  return difference<.38&&Math.hypot(x.x-y.x,x.y-y.y)<.18&&ratio>.45&&ratio<2.2
}

export function thumbnail(target:TargetCutout,mirror:boolean){
  const source=document.createElement('canvas');source.width=target.width;source.height=target.height
  const context=source.getContext('2d')!,image=new ImageData(new Uint8ClampedArray(target.pixels),target.width,target.height)
  for(let i=0;i<target.mask.length;i++)image.data[i*4+3]=Math.round(target.mask[i]!*255)
  context.putImageData(image,0,0)
  const out=document.createElement('canvas');out.width=192;out.height=192
  const ctx=out.getContext('2d')!,b=target.bounds,scale=176/Math.max(b.width,b.height),w=b.width*scale,h=b.height*scale
  if(mirror){ctx.translate(192,0);ctx.scale(-1,1)}
  ctx.drawImage(source,b.x,b.y,b.width,b.height,(192-w)/2,(192-h)/2,w,h)
  return out.toDataURL('image/webp',.85)
}

export const COLLECTION_KEY='minecraft-camera-collection-v1'
export function loadCollection(storage:Pick<Storage,'getItem'>):CollectedItem[]{
  try{
    const items:unknown=JSON.parse(storage.getItem(COLLECTION_KEY)??'[]')
    if(!Array.isArray(items))return[]
    return items.filter((item):item is CollectedItem=>Boolean(item&&typeof item.id==='string'&&typeof item.name==='string'&&(item.kind==='person'||item.kind==='object')&&typeof item.created==='number'&&typeof item.image==='string'&&item.image.length<250000&&/^data:image\/(webp|png);base64,[A-Za-z0-9+/=]+$/.test(item.image))).slice(0,COLLECTION_LIMIT)
  }catch{return[]}
}
