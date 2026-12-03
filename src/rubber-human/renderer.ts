import * as T from 'three'
import { coverScale } from '../watertouch/tracking.ts'
import { FLOW_STEPS,PATCH } from './model.ts'
import type { RubberHuman,Pose } from './model.ts'

const planeVertex=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`
const coordinates=`
uniform vec2 uCenter;uniform float uWidth;uniform float uRoll;uniform float uAspect;
vec2 localPoint(vec2 p){vec2 d=(p-uCenter)/uWidth;float c=cos(uRoll),s=sin(uRoll);return vec2(c*d.x+s*d.y,-s*d.x+c*d.y);}
vec2 patchUV(vec2 p){return p/vec2(${PATCH.width},${PATCH.height})+.5;}
`
const backgroundFragment=`
varying vec2 vUv;uniform sampler2D uVideo;uniform sampler2D uMask;uniform vec2 uCover;uniform float uActive;uniform vec3 uSkinL;uniform vec3 uSkinR;
${coordinates}
void main(){
 vec2 p=vec2(vUv.x,1.-vUv.y),uv=(p-.5)*uCover+.5;uv.x=1.-uv.x;
 vec3 camera=texture2D(uVideo,vec2(uv.x,1.-uv.y)).rgb;
 vec2 local=localPoint(p*vec2(uAspect,1.));vec2 maskUV=patchUV(local/1.015);
 float mask=texture2D(uMask,vec2(maskUV.x,1.-maskUV.y)).a*uActive;
 if(maskUV.x<0.||maskUV.x>1.||maskUV.y<0.||maskUV.y>1.)mask=0.;
 vec3 skin=mix(uSkinL,uSkinR,smoothstep(-.45,.45,local.x));
 gl_FragColor=vec4(mix(camera,skin,mask),1.);
}`
const faceVertex=`
varying vec2 vUv;uniform vec4 uGrips[2];uniform vec4 uOffsets;uniform int uCount;
${coordinates}
void main(){
 vUv=uv;vec2 p=position.xy;
 for(int j=0;j<2;j++){
  if(j>=uCount)break;
  vec2 delta=j==0?uOffsets.xy:uOffsets.zw,step=delta/float(${FLOW_STEPS});
  float radius=.28+min(.12,length(delta)*.035);
  for(int i=0;i<${FLOW_STEPS};i++){vec2 d=p-uGrips[j].xy-step*float(i);p+=step*exp(-dot(d,d)/(radius*radius));}
 }
 float c=cos(uRoll),s=sin(uRoll);vec2 screen=uCenter+vec2(c*p.x-s*p.y,s*p.x+c*p.y)*uWidth;
 gl_Position=vec4(screen.x/uAspect*2.-1.,1.-screen.y*2.,0.,1.);
}`
const faceFragment=`
varying vec2 vUv;uniform sampler2D uFace;uniform sampler2D uMask;
void main(){vec2 uv=vec2(vUv.x,1.-vUv.y);float alpha=texture2D(uMask,uv).a;if(alpha<.005)discard;gl_FragColor=vec4(texture2D(uFace,uv).rgb,alpha);}
`

/** GPU deformation of a dense live face texture. The undeformed face beneath it
 * is replaced exclusively with sampled cheek colors, never a second face image. */
export class RubberRenderer {
  readonly renderer:T.WebGLRenderer
  private scene=new T.Scene();private camera=new T.Camera();private video:HTMLVideoElement
  private background:T.ShaderMaterial;private material:T.ShaderMaterial;private mesh:T.Mesh
  private quad=new T.PlaneGeometry(2,2);private geometry:T.PlaneGeometry
  private videoTexture:T.VideoTexture;private faceTexture:T.CanvasTexture;private maskTexture:T.CanvasTexture
  private patch=document.createElement('canvas');private mask=document.createElement('canvas');private sample=document.createElement('canvas')
  private patchContext:CanvasRenderingContext2D;private maskContext:CanvasRenderingContext2D;private sampleContext:CanvasRenderingContext2D
  private captured=false;private lastCapture=0;private lastMask=0;private lastSample=0;private width=1;private height=1
  private skinL=new T.Vector3(.64,.43,.33);private skinR=this.skinL.clone();private common:{[key:string]:T.IUniform}
  constructor(host:HTMLElement,video:HTMLVideoElement){
    this.video=video;this.renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});this.renderer.setClearColor('#171b25');this.renderer.outputColorSpace=T.LinearSRGBColorSpace
    host.append(this.renderer.domElement);this.renderer.domElement.setAttribute('aria-label','집어 당기면 고무처럼 늘어나는 카메라 얼굴')
    this.videoTexture=new T.VideoTexture(video);this.videoTexture.colorSpace=T.NoColorSpace
    this.patch.width=512;this.patch.height=Math.round(512*PATCH.height/PATCH.width);this.patchContext=this.patch.getContext('2d')!
    this.mask.width=384;this.mask.height=Math.round(384*PATCH.height/PATCH.width);this.maskContext=this.mask.getContext('2d')!
    this.sample.width=160;this.sample.height=120;this.sampleContext=this.sample.getContext('2d',{willReadFrequently:true})!
    this.faceTexture=new T.CanvasTexture(this.patch);this.maskTexture=new T.CanvasTexture(this.mask)
    for(const texture of [this.faceTexture,this.maskTexture]){texture.minFilter=T.LinearFilter;texture.magFilter=T.LinearFilter;texture.generateMipmaps=false;texture.colorSpace=T.NoColorSpace}
    this.common={uCenter:{value:new T.Vector2()},uWidth:{value:1},uRoll:{value:0},uAspect:{value:1},uMask:{value:this.maskTexture}}
    this.background=new T.ShaderMaterial({vertexShader:planeVertex,fragmentShader:backgroundFragment,uniforms:{...this.common,uVideo:{value:this.videoTexture},uCover:{value:new T.Vector2(1,1)},uActive:{value:0},uSkinL:{value:this.skinL},uSkinR:{value:this.skinR}},depthTest:false,depthWrite:false})
    const backdrop=new T.Mesh(this.quad,this.background);backdrop.frustumCulled=false;backdrop.renderOrder=0;this.scene.add(backdrop)
    this.geometry=new T.PlaneGeometry(PATCH.width,PATCH.height,112,152)
    // Three's plane UV has its origin at the lower left; local face space is top down.
    const positions=this.geometry.getAttribute('position'),uv=this.geometry.getAttribute('uv')
    for(let i=0;i<positions.count;i++){positions.setY(i,-positions.getY(i));uv.setY(i,1-uv.getY(i))}
    this.material=new T.ShaderMaterial({vertexShader:faceVertex,fragmentShader:faceFragment,uniforms:{...this.common,uFace:{value:this.faceTexture},uGrips:{value:[new T.Vector4(),new T.Vector4()]},uOffsets:{value:new T.Vector4()},uCount:{value:0}},transparent:true,side:T.DoubleSide,depthTest:false,depthWrite:false})
    this.mesh=new T.Mesh(this.geometry,this.material);this.mesh.frustumCulled=false;this.mesh.renderOrder=1;this.scene.add(this.mesh)
    this.resize(host.clientWidth,host.clientHeight)
  }
  resize(width:number,height:number){this.width=width;this.height=height;this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));this.renderer.setSize(width,height);this.common.uAspect!.value=width/height;this.captured=false}
  private drawOval(pose:Pose){
    const ctx=this.maskContext,w=this.mask.width,h=this.mask.height,points=pose.oval.map(p=>({x:(p.x/PATCH.width+.5)*w,y:(p.y/PATCH.height+.5)*h}))
    ctx.clearRect(0,0,w,h);ctx.fillStyle='#fff';ctx.shadowColor='#fff';ctx.shadowBlur=1.5;ctx.beginPath()
    const first=points[0]!,last=points.at(-1)!;ctx.moveTo((first.x+last.x)/2,(first.y+last.y)/2)
    for(let i=0;i<points.length;i++){const p=points[i]!,next=points[(i+1)%points.length]!;ctx.quadraticCurveTo(p.x,p.y,(p.x+next.x)/2,(p.y+next.y)/2)}
    ctx.closePath();ctx.fill();this.maskTexture.needsUpdate=true
  }
  private capture(pose:Pose){
    const ctx=this.patchContext,w=this.patch.width,h=this.patch.height,aspect=this.width/this.height,videoAspect=this.video.videoWidth/this.video.videoHeight,cover=Math.max(aspect/videoAspect,1)
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h);ctx.translate(w/2,h/2);ctx.scale(w/PATCH.width,h/PATCH.height);ctx.rotate(-pose.roll);ctx.scale(1/pose.width,1/pose.width);ctx.translate(-pose.center.x,-pose.center.y)
    ctx.translate(aspect,0);ctx.scale(-1,1);ctx.drawImage(this.video,(aspect-cover*videoAspect)/2,(1-cover)/2,cover*videoAspect,cover)
    this.faceTexture.needsUpdate=true;this.captured=true
  }
  private sampleSkin(pose:Pose){
    const ctx=this.sampleContext,w=this.sample.width,h=this.sample.height,aspect=this.width/this.height,scale=coverScale(this.video.videoWidth/this.video.videoHeight,aspect)
    ctx.drawImage(this.video,0,0,w,h)
    const colors=pose.cheeks.map(p=>{
      const u=.5+(.5-p.x/aspect)*scale.x,v=.5+(p.y-.5)*scale.y,x=Math.min(w-4,Math.max(0,Math.round(u*w)-1)),y=Math.min(h-4,Math.max(0,Math.round(v*h)-1)),data=ctx.getImageData(x,y,4,4).data
      let r=0,g=0,b=0;for(let i=0;i<data.length;i+=4){r+=data[i]!;g+=data[i+1]!;b+=data[i+2]!}return new T.Vector3(r/4080,g/4080,b/4080)
    })
    const left=colors[0]!.clone().add(colors[2]!).multiplyScalar(.5),right=colors[1]!.clone().add(colors[3]!).multiplyScalar(.5)
    this.skinL.lerp(left,this.captured?.12:1);this.skinR.lerp(right,this.captured?.12:1)
  }
  render(model:RubberHuman,time:number){
    if(this.video.readyState<2)return
    const aspect=this.width/this.height,cover=coverScale(this.video.videoWidth/this.video.videoHeight,aspect)
    this.background.uniforms.uCover!.value.set(cover.x,cover.y)
    const pose=model.pose;this.mesh.visible=Boolean(pose&&model.stretching)
    this.background.uniforms.uActive!.value=pose&&model.stretching?1:0
    if(pose){
      this.common.uCenter!.value.set(pose.center.x,pose.center.y);this.common.uWidth!.value=pose.width;this.common.uRoll!.value=pose.roll
      if(time-this.lastMask>45){this.drawOval(pose);this.lastMask=time}
      if(time-this.lastSample>100){this.sampleSkin(pose);this.lastSample=time}
      // Preserve the last unobstructed face while fingers are in front of it.
      const handNear=model.cursors.some(hand=>Math.hypot(hand.point.x-pose.center.x,hand.point.y-pose.center.y)<pose.width*.85)
      if(!this.captured||(!model.stretching&&!handNear&&time-this.lastCapture>32)){this.capture(pose);this.lastCapture=time}
      this.material.uniforms.uCount!.value=model.grips.length
      const grips=this.material.uniforms.uGrips!.value as T.Vector4[],offsets=this.material.uniforms.uOffsets!.value as T.Vector4;offsets.set(0,0,0,0)
      model.grips.forEach((grip,i)=>{grips[i]!.set(grip.anchor.x,grip.anchor.y,0,0);if(i===0){offsets.x=grip.offset.x;offsets.y=grip.offset.y}else{offsets.z=grip.offset.x;offsets.w=grip.offset.y}})
    }
    this.renderer.render(this.scene,this.camera)
  }
  invalidate(){this.captured=false}
  dispose(){this.videoTexture.dispose();this.faceTexture.dispose();this.maskTexture.dispose();this.background.dispose();this.material.dispose();this.quad.dispose();this.geometry.dispose();this.renderer.dispose();this.renderer.domElement.remove()}
}
