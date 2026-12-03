import * as T from 'three'
import { coverScale } from '../watertouch/tracking.ts'
import { extrudeSprite } from './geometry.ts'
import { swingPose } from './model.ts'
import type { MinecraftGame } from './model.ts'
import type { MinecraftAssets } from './assets.ts'

const videoVertex='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}'
const videoFragment=`varying vec2 vUv;uniform sampler2D uVideo;uniform sampler2D uMask;uniform vec2 uCover;uniform float uHurt;uniform float uFresh;uniform float uMirror;
void main(){vec2 p=vec2(vUv.x,1.-vUv.y),uv=(p-.5)*uCover+.5;uv.x=mix(uv.x,1.-uv.x,uMirror);vec3 camera=texture2D(uVideo,vec2(uv.x,1.-uv.y)).rgb;float person=smoothstep(.35,.75,texture2D(uMask,uv).r)*uFresh;gl_FragColor=vec4(mix(camera,vec3(1.,0.,0.),person*uHurt*.30),1.);}`
const radians=T.MathUtils.degToRad

export class MinecraftRenderer {
  readonly renderer:T.WebGLRenderer
  private scene=new T.Scene();private camera:T.PerspectiveCamera;private backdrop=new T.Scene();private flatCamera=new T.Camera()
  private video:HTMLVideoElement;private videoTexture:T.VideoTexture;private maskTexture:T.DataTexture;private maskBytes=new Uint8Array(4);private maskVersion=''
  private background:T.ShaderMaterial;private plane=new T.PlaneGeometry(2,2);private rig=new T.Group();private sword:T.Mesh;private matrix=new T.Matrix4();private temporary=new T.Matrix4()
  private arm:T.Mesh;private wrist=new T.Vector3();private elbow=new T.Vector3();private direction=new T.Vector3();private up=new T.Vector3(0,1,0)
  private hand=new T.Group()
  private geometries:T.BufferGeometry[]=[];private materials:T.Material[]=[];private textures:T.Texture[]=[];private width=1;private height=1
  constructor(host:HTMLElement,video:HTMLVideoElement,assets:MinecraftAssets){
    this.video=video;this.renderer=new T.WebGLRenderer({antialias:false,alpha:false,powerPreference:'high-performance'});this.renderer.setClearColor('#182321');this.renderer.autoClear=false;this.renderer.outputColorSpace=T.SRGBColorSpace
    this.renderer.domElement.setAttribute('aria-hidden','true');host.append(this.renderer.domElement)
    this.camera=new T.PerspectiveCamera(70,1,.05,20)
    this.videoTexture=new T.VideoTexture(video);this.videoTexture.colorSpace=T.NoColorSpace
    this.maskTexture=new T.DataTexture(this.maskBytes,1,1,T.RGBAFormat);this.maskTexture.minFilter=T.LinearFilter;this.maskTexture.magFilter=T.LinearFilter;this.maskTexture.needsUpdate=true
    this.background=new T.ShaderMaterial({vertexShader:videoVertex,fragmentShader:videoFragment,uniforms:{uVideo:{value:this.videoTexture},uMask:{value:this.maskTexture},uCover:{value:new T.Vector2(1,1)},uHurt:{value:0},uFresh:{value:0},uMirror:{value:1}},depthTest:false,depthWrite:false})
    const screen=new T.Mesh(this.plane,this.background);screen.frustumCulled=false;this.backdrop.add(screen)
    const canvas=document.createElement('canvas');canvas.width=assets.sword.width;canvas.height=assets.sword.height;const ctx=canvas.getContext('2d')!;ctx.drawImage(assets.sword,0,0)
    const shell=extrudeSprite(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height),geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.BufferAttribute(shell.positions,3));geometry.setAttribute('normal',new T.BufferAttribute(shell.normals,3));geometry.setAttribute('uv',new T.BufferAttribute(shell.uvs,2));geometry.setIndex(shell.indices);this.geometries.push(geometry)
    const texture=new T.Texture(assets.sword);texture.needsUpdate=true;texture.magFilter=T.NearestFilter;texture.minFilter=T.NearestFilter;texture.generateMipmaps=false;texture.colorSpace=T.SRGBColorSpace;this.textures.push(texture)
    const material=new T.MeshLambertMaterial({map:texture,alphaTest:.5,side:T.DoubleSide});this.materials.push(material);this.sword=new T.Mesh(geometry,material);this.sword.frustumCulled=false;this.rig.add(this.sword)
    this.makeHand();this.rig.matrixAutoUpdate=false;this.scene.add(this.rig)
    const armGeometry=new T.BoxGeometry(.13,1,.14),armMaterial=new T.MeshLambertMaterial({color:'#327fa9'});this.geometries.push(armGeometry);this.materials.push(armMaterial);this.arm=new T.Mesh(armGeometry,armMaterial);this.scene.add(this.arm)
    this.scene.add(new T.AmbientLight('#ffffff',1.35));const light=new T.DirectionalLight('#ffffff',2);light.position.set(-2,4,5);this.scene.add(light)
    const fill=new T.DirectionalLight('#d0f2ff',.5);fill.position.set(3,0,-3);this.scene.add(fill)
    this.resize(host.clientWidth,host.clientHeight)
  }
  private makeHand(){
    const grip=this.hand;grip.position.set(-.32,-.31,.065);grip.rotation.z=-Math.PI/4
    const box=(w:number,h:number,d:number,y:number,color:string)=>{
      const geometry=new T.BoxGeometry(w,h,d),material=new T.MeshLambertMaterial({color});this.geometries.push(geometry);this.materials.push(material)
      const mesh=new T.Mesh(geometry,material);mesh.position.y=y;grip.add(mesh)
    }
    // Joined block hand and sleeve: the guard sits above the fingers.
    box(.18,.19,.19,-.035,'#bd8c67');box(.19,.08,.20,-.16,'#276a9a')
    this.rig.add(grip)
  }
  resize(width:number,height:number){
    this.width=width;this.height=height;this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.75));this.renderer.setSize(width,height)
    this.camera.aspect=width/height;this.camera.updateProjectionMatrix()
  }
  private updateMask(game:MinecraftGame,time:number){
    const object=!game.personTargeting(time)?game.target(time):undefined
    const mask=object?{data:object.mask,width:object.width,height:object.height}:game.mask
    const version=object?'object-'+object.time:'person-'+game.mask.version
    if(!mask.width||version===this.maskVersion)return;this.maskVersion=version
    if(this.maskTexture.image.width!==mask.width||this.maskTexture.image.height!==mask.height){this.maskBytes=new Uint8Array(mask.width*mask.height*4);this.maskTexture.dispose();this.maskTexture=new T.DataTexture(this.maskBytes,mask.width,mask.height,T.RGBAFormat);this.maskTexture.minFilter=T.LinearFilter;this.maskTexture.magFilter=T.LinearFilter;this.background.uniforms.uMask!.value=this.maskTexture}
    for(let i=0;i<mask.data.length;i++){const value=Math.round(Math.max(0,Math.min(1,mask.data[i]!))*255),index=i*4;this.maskBytes[index]=value;this.maskBytes[index+1]=value;this.maskBytes[index+2]=value;this.maskBytes[index+3]=255}
    this.maskTexture.needsUpdate=true
  }
  render(game:MinecraftGame,time:number){
    this.renderer.clear()
    if(this.video.readyState>=2&&this.video.srcObject){
      this.updateMask(game,time);const cover=coverScale(this.video.videoWidth/this.video.videoHeight,this.width/this.height)
      this.background.uniforms.uCover!.value.set(cover.x,cover.y);this.background.uniforms.uHurt!.value=game.hurtAmount(time);this.background.uniforms.uFresh!.value=game.targeting(time)?1:0;this.background.uniforms.uMirror!.value=game.mask.mirror?1:0
      this.renderer.render(this.backdrop,this.flatCamera)
    }
    const pose=swingPose(game.swinging(time)?game.progress(time):0),mobile=Math.min(1,this.width/this.height/1.15)
    this.matrix.identity().makeTranslation((pose.x-.20)*mobile,pose.y+.14,pose.z-.03)
    this.matrix.multiply(this.temporary.makeRotationY(radians(pose.yaw)))
    this.matrix.multiply(this.temporary.makeRotationZ(radians(pose.roll)))
    this.matrix.multiply(this.temporary.makeRotationX(radians(pose.pitch)))
    this.matrix.multiply(this.temporary.makeRotationY(radians(pose.finalYaw)))
    // Vanilla handheld display transform; a small portrait adjustment keeps the
    // same three-dimensional item visible on narrower phone viewports.
    this.matrix.multiply(this.temporary.makeTranslation(1.13/16,3.2/16,1.13/16))
    const rotation=new T.Euler(0,radians(-90+(1-mobile)*28),radians(25),'XYZ')
    // Generated-item sprite X runs opposite to Three's front-face X. Convert it
    // here so the blade points up/inward and the grip remains in the right hand.
    this.matrix.multiply(this.temporary.makeRotationFromEuler(rotation));this.matrix.multiply(this.temporary.makeScale(-.68,.68,.68))
    this.rig.matrix.copy(this.matrix);this.sword.visible=game.armed
    // Java renders the held item on its own; the block arm is shown only when
    // the selected slot is empty. This also keeps the sword sweep unobstructed.
    this.hand.visible=!game.armed;this.arm.visible=!game.armed
    // Keep the forearm connected to the wrist while extending down toward the
    // viewer, instead of rotating a long cube into the middle of the camera.
    const offset=.18/Math.sqrt(2)
    this.wrist.set(-.32-offset,-.31-offset,.065).applyMatrix4(this.matrix)
    this.elbow.set(Math.max(.65*mobile,this.wrist.x+.12),-1.05,Math.min(-.48,this.wrist.z))
    this.direction.subVectors(this.elbow,this.wrist);this.arm.position.copy(this.wrist).add(this.elbow).multiplyScalar(.5);this.arm.scale.y=this.direction.length();this.arm.quaternion.setFromUnitVectors(this.up,this.direction.normalize())
    this.renderer.clearDepth();this.renderer.render(this.scene,this.camera)
  }
  dispose(){this.videoTexture.dispose();this.maskTexture.dispose();this.background.dispose();this.plane.dispose();this.geometries.forEach(g=>g.dispose());this.materials.forEach(m=>m.dispose());this.textures.forEach(t=>t.dispose());this.renderer.dispose();this.renderer.domElement.remove()}
}
