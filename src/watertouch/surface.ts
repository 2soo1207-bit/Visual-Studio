import * as T from 'three'
import { coverScale } from './tracking.ts'
import type { Stroke, Tip } from './tracking.ts'
import type { Vortex } from './vortices.ts'
const vertex=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`
const simulation=`
precision highp float;varying vec2 vUv;
uniform sampler2D uState;uniform vec2 uCell;uniform float uAspect;
uniform vec4 uStrokes[24];uniform float uForce[24];uniform int uCount;
uniform vec4 uVortices[2];uniform vec2 uVortexMotion[2];
vec2 rotateWater(vec2 p,float angle){float c=cos(angle),s=sin(angle);return mat2(c,-s,s,c)*p;}
vec2 flowUV(vec2 uv){
 for(int i=0;i<2;i++){
  vec4 vortex=uVortices[i];if(vortex.w<.001)continue;
  vec2 relative=(uv-vortex.xy)*vec2(uAspect,1.);
  float falloff=exp(-dot(relative,relative)/max(.0001,vortex.z*vortex.z));
  relative=rotateWater(relative,-uVortexMotion[i].y*vortex.w*falloff/60.);
  uv=vortex.xy+relative/vec2(uAspect,1.);
 }
 return uv;
}
float heightAt(vec2 uv){return texture2D(uState,clamp(flowUV(uv),uCell,1.-uCell)).r;}
void main(){
 vec2 state=texture2D(uState,flowUV(vUv)).rg;
 float lap=heightAt(vUv+vec2(uCell.x,0.))+heightAt(vUv-vec2(uCell.x,0.))+heightAt(vUv+vec2(0.,uCell.y))+heightAt(vUv-vec2(0.,uCell.y))-4.*state.r;
 float velocity=(state.g+lap*.43)*.988;
 float h=(state.r+velocity)*.999;
 vec2 p=vUv*vec2(uAspect,1.);
 for(int i=0;i<24;i++){
  if(i>=uCount)break;
  vec2 a=uStrokes[i].xy*vec2(uAspect,1.),b=uStrokes[i].zw*vec2(uAspect,1.),d=b-a;
  float t=clamp(dot(p-a,d)/max(dot(d,d),.000001),0.,1.);
  float dist=length(p-a-t*d);
  h+=exp(-dist*dist/.000055)*uForce[i]*.14;
 }
 // A shallow central depression feeds gentle waves into the rotating current.
 for(int i=0;i<2;i++){
  vec4 vortex=uVortices[i];if(vortex.w<.001)continue;
  vec2 d=(vUv-vortex.xy)*vec2(uAspect,1.);
  float bowl=exp(-dot(d,d)/max(.0001,vortex.z*vortex.z*.4));
  h+=(-.04-h)*bowl*vortex.w*.007;
 }
 float edge=smoothstep(0.,.025,min(min(vUv.x,1.-vUv.x),min(vUv.y,1.-vUv.y)));
 gl_FragColor=vec4(clamp(h,-.8,.8)*edge,clamp(velocity,-.6,.6)*edge,0.,1.);
}`
const refraction=`
precision highp float;varying vec2 vUv;
uniform sampler2D uVideo;uniform sampler2D uState;uniform vec2 uCell;uniform vec2 uCover;uniform float uMirror;uniform float uStrength;uniform float uAspect;
uniform vec4 uVortices[2];uniform vec2 uVortexMotion[2];
vec2 swirlUV(vec2 uv){
 for(int i=0;i<2;i++){
  vec4 vortex=uVortices[i];if(vortex.w<.001)continue;
  vec2 relative=(uv-vortex.xy)*vec2(uAspect,1.);
  float edge=max(0.,1.-length(relative)/max(.001,vortex.z*2.1));
  if(edge<=0.)continue;
  float falloff=edge*edge;
  float angle=-uVortexMotion[i].x*falloff,c=cos(angle),s=sin(angle);
  vec2 rotated=mat2(c,-s,s,c)*relative*(1.-.045*vortex.w*falloff);
  uv+=((rotated-relative)/vec2(uAspect,1.))*min(.97,vortex.w*uStrength);
 }
 return uv;
}
float h(vec2 p){return texture2D(uState,p).r;}
vec2 cameraUV(vec2 p){vec2 uv=(p-.5)*uCover+.5;uv.x=mix(uv.x,1.-uv.x,uMirror);return clamp(uv,.001,.999);}
void main(){
 vec2 slope=vec2(h(vUv-vec2(uCell.x,0.))-h(vUv+vec2(uCell.x,0.)),h(vUv-vec2(0.,uCell.y))-h(vUv+vec2(0.,uCell.y)));
 vec2 offset=slope*1.65*uStrength;
 vec2 refracted=swirlUV(vUv);
 vec3 color=texture2D(uVideo,cameraUV(refracted+offset)).rgb;
 // Slight dispersion and light on the ridges make the displacement read as water.
 color.r=texture2D(uVideo,cameraUV(refracted+offset*1.025)).r;
 color.b=texture2D(uVideo,cameraUV(refracted+offset*.975)).b;
 vec3 normal=normalize(vec3(slope*18.,1.));
 float highlight=pow(max(0.,dot(normal,normalize(vec3(-.35,.5,1.)))),32.);
 float flatLight=pow(dot(vec3(0.,0.,1.),normalize(vec3(-.35,.5,1.))),32.);
 color+=vec3(.68,.88,1.)*(highlight-flatLight)*.20*uStrength;
 gl_FragColor=vec4(color,1.);
}`
export class WaterSurface {
  readonly renderer:T.WebGLRenderer
  private host:HTMLElement
  private video:HTMLVideoElement
  private camera=new T.Camera()
  private scene=new T.Scene()
  private compute=new T.Scene()
  private geometry=new T.PlaneGeometry(2,2)
  private targets:T.WebGLRenderTarget[]=[]
  private stateMaterial:T.ShaderMaterial
  private displayMaterial:T.ShaderMaterial
  private texture:T.VideoTexture
  private pending:Stroke[]=[]
  private overlay:HTMLCanvasElement
  private tips:Tip[]=[]
  private carry=0
  private observer:ResizeObserver
  markers=true
  constructor(host:HTMLElement,video:HTMLVideoElement){
    this.host=host;this.video=video
    this.renderer=new T.WebGLRenderer({antialias:false,alpha:false,powerPreference:'high-performance'})
    if(!this.renderer.extensions.has('EXT_color_buffer_float')){this.renderer.dispose();throw new Error('이 기기는 물 표면 효과에 필요한 WebGL 부동소수점 텍스처를 지원하지 않습니다.')}
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.renderer.setClearColor('#071621');this.renderer.domElement.setAttribute('aria-label','손끝에 반응하는 카메라 물 표면')
    host.append(this.renderer.domElement)
    this.overlay=document.createElement('canvas');this.overlay.className='water-markers';this.overlay.setAttribute('aria-hidden','true');host.append(this.overlay)
    this.texture=new T.VideoTexture(video);this.texture.colorSpace=T.SRGBColorSpace;this.texture.needsUpdate=true
    this.stateMaterial=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:simulation,uniforms:{uState:{value:null},uCell:{value:new T.Vector2()},uAspect:{value:1},uStrokes:{value:Array.from({length:24},()=>new T.Vector4())},uForce:{value:Array<number>(24).fill(0)},uCount:{value:0},uVortices:{value:Array.from({length:2},()=>new T.Vector4())},uVortexMotion:{value:Array.from({length:2},()=>new T.Vector2())}}})
    this.displayMaterial=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:refraction,uniforms:{uVideo:{value:this.texture},uState:{value:null},uCell:{value:new T.Vector2()},uCover:{value:new T.Vector2(1,1)},uMirror:{value:1},uStrength:{value:1},uAspect:{value:1},uVortices:{value:Array.from({length:2},()=>new T.Vector4())},uVortexMotion:{value:Array.from({length:2},()=>new T.Vector2())}}})
    this.compute.add(new T.Mesh(this.geometry,this.stateMaterial));this.scene.add(new T.Mesh(this.geometry,this.displayMaterial))
    this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(host);this.resize()
  }
  resize(){
    const width=this.host.clientWidth,height=this.host.clientHeight;if(!width||!height)return
    this.renderer.setSize(width,height);this.displayMaterial.uniforms.uAspect!.value=width/height;this.overlay.width=width;this.overlay.height=height
    const aspect=width/height,long=innerWidth<700?320:448,w=Math.max(96,Math.round(aspect>=1?long:long*aspect)),h=Math.max(96,Math.round(aspect>=1?long/aspect:long))
    if(this.targets[0]?.width!==w||this.targets[0]?.height!==h){
      this.targets.forEach(t=>t.dispose());this.targets=Array.from({length:2},()=>new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,format:T.RGBAFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false,stencilBuffer:false}))
      this.stateMaterial.uniforms.uCell!.value.set(1/w,1/h);this.stateMaterial.uniforms.uAspect!.value=aspect;this.displayMaterial.uniforms.uCell!.value.set(1/w,1/h);this.clear()
    }
    const scale=coverScale((this.video.videoWidth||1280)/(this.video.videoHeight||720),aspect);this.displayMaterial.uniforms.uCover!.value.set(scale.x,scale.y)
  }
  setMirror(value:boolean){this.displayMaterial.uniforms.uMirror!.value=Number(value);this.clear()}
  setStrength(value:number){this.displayMaterial.uniforms.uStrength!.value=value}
  setTips(tips:Tip[]){this.tips=tips}
  setVortices(vortices:Vortex[]){
    for(const material of [this.stateMaterial,this.displayMaterial])for(let i=0;i<2;i++){
      const vortex=vortices[i],data=material.uniforms.uVortices!.value[i] as T.Vector4,motion=material.uniforms.uVortexMotion!.value[i] as T.Vector2
      if(vortex){data.set(vortex.x,1-vortex.y,vortex.radius,vortex.strength);motion.set(vortex.phase,vortex.angularSpeed)}else{data.set(0,0,0,0);motion.set(0,0)}
    }
  }
  disturb(strokes:Stroke[]){this.pending.push(...strokes);if(this.pending.length>24)this.pending.splice(0,this.pending.length-24)}
  clear(){const color=this.renderer.getClearColor(new T.Color()),alpha=this.renderer.getClearAlpha();this.renderer.setClearColor(0,0);for(const target of this.targets){this.renderer.setRenderTarget(target);this.renderer.clear()}this.renderer.setRenderTarget(null);this.renderer.setClearColor(color,alpha);this.pending=[];this.carry=0;this.setVortices([])}
  render(dt:number){
    this.carry+=Math.min(.06,dt)
    while(this.carry>=1/60){
      const count=this.pending.length;this.stateMaterial.uniforms.uCount!.value=count
      for(let i=0;i<count;i++){const s=this.pending[i]!;this.stateMaterial.uniforms.uStrokes!.value[i].set(s.px,1-s.py,s.x,1-s.y);this.stateMaterial.uniforms.uForce!.value[i]=s.force}
      this.stateMaterial.uniforms.uState!.value=this.targets[0]!.texture
      this.renderer.setRenderTarget(this.targets[1]!);this.renderer.render(this.compute,this.camera);this.targets.reverse();this.pending=[];this.carry-=1/60
    }
    this.displayMaterial.uniforms.uState!.value=this.targets[0]!.texture
    this.renderer.setRenderTarget(null);this.renderer.render(this.scene,this.camera)
    const context=this.overlay.getContext('2d')!;context.clearRect(0,0,this.overlay.width,this.overlay.height)
    if(this.markers)for(const tip of this.tips){const x=tip.x*this.overlay.width,y=tip.y*this.overlay.height;context.beginPath();context.arc(x,y,5,0,Math.PI*2);context.strokeStyle='#d5f9ffbb';context.lineWidth=1;context.stroke();context.beginPath();context.arc(x,y,1.5,0,Math.PI*2);context.fillStyle='#e3fcff';context.fill()}
  }
  dispose(){this.observer.disconnect();this.targets.forEach(t=>t.dispose());this.texture.dispose();this.geometry.dispose();this.stateMaterial.dispose();this.displayMaterial.dispose();this.renderer.dispose();this.renderer.domElement.remove();this.overlay.remove()}
}
