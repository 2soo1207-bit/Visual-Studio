/** Extrude a pixel sprite into a closed one-pixel-thick item shell. The two
 * textured faces and only exposed edge faces match generated Minecraft items. */
export function extrudeSprite(rgba:Uint8ClampedArray,width:number,height:number){
  const positions:number[]=[],normals:number[]=[],uvs:number[]=[],indices:number[]=[]
  let edges=0,opaque=0
  function quad(points:number[][],normal:number[],uv:number[][]){const base=positions.length/3;for(let i=0;i<4;i++){positions.push(...points[i]!);normals.push(...normal);uvs.push(...uv[i]!)}indices.push(base,base+1,base+2,base,base+2,base+3)}
  const front=.5/16,back=-front
  quad([[-.5,-.5,front],[.5,-.5,front],[.5,.5,front],[-.5,.5,front]],[0,0,1],[[0,0],[1,0],[1,1],[0,1]])
  quad([[.5,-.5,back],[-.5,-.5,back],[-.5,.5,back],[.5,.5,back]],[0,0,-1],[[1,0],[0,0],[0,1],[1,1]])
  const solid=(x:number,y:number)=>x>=0&&y>=0&&x<width&&y<height&&rgba[(y*width+x)*4+3]!>127
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    if(!solid(x,y))continue;opaque++
    const x0=x/width-.5,x1=(x+1)/width-.5,y1=.5-y/height,y0=.5-(y+1)/height,u=(x+.5)/width,v=1-(y+.5)/height,uv=Array.from({length:4},()=>[u,v])
    if(!solid(x-1,y)){quad([[x0,y0,back],[x0,y0,front],[x0,y1,front],[x0,y1,back]],[-1,0,0],uv);edges++}
    if(!solid(x+1,y)){quad([[x1,y0,front],[x1,y0,back],[x1,y1,back],[x1,y1,front]],[1,0,0],uv);edges++}
    if(!solid(x,y-1)){quad([[x0,y1,front],[x1,y1,front],[x1,y1,back],[x0,y1,back]],[0,1,0],uv);edges++}
    if(!solid(x,y+1)){quad([[x0,y0,back],[x1,y0,back],[x1,y0,front],[x0,y0,front]],[0,-1,0],uv);edges++}
  }
  return{positions:new Float32Array(positions),normals:new Float32Array(normals),uvs:new Float32Array(uvs),indices,edges,opaque}
}
