import './watertouch/style.css'
import { VortexField } from './watertouch/vortices.ts'
import { FingertipTracker } from './watertouch/tracking.ts'
import type { TrackedHand } from './watertouch/tracking.ts'
import type { WaterSurface } from './watertouch/surface.ts'

export function createWaterTouchRoom(root:HTMLElement){
  root.innerHTML=`
    <div class="water-stage"></div><video class="water-source" muted autoplay playsinline aria-hidden="true"></video>
    <header class="water-header"><div><p>CAMERA EXPERIMENT / 10 FINGERTIPS</p><h1>Water<span>Touch</span><i aria-hidden="true">◌</i></h1></div><div class="water-actions"><button class="water-camera" type="button">카메라 켜기 <span aria-hidden="true">↗</span></button><button class="water-flip" type="button" disabled aria-label="전면·후면 카메라 전환">카메라 전환</button></div></header>
    <div class="water-entry"><div class="water-entry-ring" aria-hidden="true"><span></span><span></span><span></span><b>◌</b></div><p class="water-eyebrow">TOUCH THE SURFACE</p><h2>카메라를 켜고<br>양손을 비춰 주세요.</h2><p class="water-instruction">열 손가락 끝을 따라 물결이 번지고,<br>검지로 원을 그리면 소용돌이가 생깁니다.</p><button class="water-start" type="button">카메라 시작 <span aria-hidden="true">↗</span></button><p class="water-private">영상은 이 기기에서만 처리되며 전송·저장되지 않습니다.</p></div>
    <div class="water-alert" role="alert" hidden></div>
    <footer class="water-footer"><div class="water-tracking"><span class="water-live-dot"></span><span class="water-status" role="status">카메라 대기 중</span><div class="water-count"><b class="water-hands">0</b> 손 <i>/</i> <b class="water-fingers">0</b> 손끝</div></div><div class="water-controls"><label class="water-strength">물결 강도 <input type="range" min="0.25" max="2" step="0.05" value="1" aria-label="물결 강도"></label><button class="water-mirror" type="button" aria-pressed="true">좌우 반전</button><button class="water-dots" type="button" aria-pressed="true">손끝 표시</button><button class="water-clear" type="button">물결 지우기</button></div><small>MediaPipe · 양손 10개 손끝 추적 <span class="water-vortex-guide">검지로 원 그리기 · 빠르게 움직일수록 강하게</span></small></footer>
  `
  const $=<T extends Element>(selector:string)=>root.querySelector<T>(selector)!
  const stage=$<HTMLElement>('.water-stage'),video=$<HTMLVideoElement>('.water-source'),entry=$<HTMLElement>('.water-entry'),alert=$<HTMLElement>('.water-alert')
  const cameraButton=$<HTMLButtonElement>('.water-camera'),startButton=$<HTMLButtonElement>('.water-start'),flipButton=$<HTMLButtonElement>('.water-flip')
  const tracker=new FingertipTracker(),vortices=new VortexField()
  let active=false,stream:MediaStream|undefined,surface:WaterSurface|undefined,worker:Worker|undefined
  let generation=0,busy=false,ready=false,inFlight=false,raf=0,last=0,lastVideoTime=-1,lastCapture=0,lastResult=0,loadTimer=0
  let mirror=true,markers=true,facing:'user'|'environment'='user',strength=1,mouse:{id:number;x:number;y:number}|undefined
  function status(text:string){$<HTMLElement>('.water-status').textContent=text}
  function counts(hands:number,fingers:number){$<HTMLElement>('.water-hands').textContent=String(hands);$<HTMLElement>('.water-fingers').textContent=String(fingers);root.dataset.hands=String(hands);root.dataset.fingertips=String(fingers)}
  function error(message:string){alert.textContent=message;alert.hidden=false;root.dataset.state='error'}
  function cameraError(reason:unknown){
    const name=reason instanceof DOMException?reason.name:''
    if(name==='NotAllowedError'||name==='SecurityError')return '카메라 권한을 허용해 주세요. 주소창의 카메라 권한을 확인한 뒤 다시 시작할 수 있습니다.'
    if(name==='NotFoundError')return '연결된 카메라를 찾지 못했습니다. 카메라 연결을 확인해 주세요.'
    if(name==='NotReadableError')return '카메라를 사용할 수 없습니다. 다른 앱에서 카메라를 사용 중인지 확인해 주세요.'
    return reason instanceof Error?reason.message:'카메라를 시작하지 못했습니다. 다시 시도해 주세요.'
  }
  function stop(){
    generation++;busy=false;ready=false;inFlight=false;clearTimeout(loadTimer);cancelAnimationFrame(raf);raf=0
    worker?.terminate();worker=undefined;stream?.getTracks().forEach(track=>track.stop());stream=undefined
    video.pause();video.srcObject=null;surface?.dispose();surface=undefined;tracker.reset();vortices.reset();root.dataset.vortices='0';mouse=undefined;counts(0,0)
    lastVideoTime=-1;lastCapture=0;lastResult=0;entry.hidden=false;alert.hidden=true;root.dataset.state='idle';cameraButton.textContent='카메라 켜기 ↗';startButton.disabled=false;startButton.textContent='카메라 시작 ↗';flipButton.disabled=true;status('카메라 대기 중')
  }
  function trackingError(message:string){
    clearTimeout(loadTimer);worker?.terminate();worker=undefined;ready=false;inFlight=false;surface?.setTips([]);tracker.reset();vortices.release();counts(0,0)
    error(message);status('손 추적 연결을 확인해 주세요');cameraButton.textContent='다시 시작 ↗'
  }
  async function start(){
    if(!active||busy)return
    stop();const current=++generation;busy=true;root.dataset.state='loading';cameraButton.textContent='시작 취소';startButton.disabled=true;startButton.textContent='카메라 준비 중…';status('카메라 연결 중')
    try{
      if(!isSecureContext||!navigator.mediaDevices?.getUserMedia)throw new Error('카메라는 localhost 또는 HTTPS 주소에서 사용할 수 있습니다. 이 컴퓨터에서는 localhost 주소로 접속해 주세요.')
      const media=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:facing},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30,max:30}}})
      if(current!==generation||!active){media.getTracks().forEach(track=>track.stop());return}
      stream=media;video.srcObject=media;await video.play()
      const module=await import('./watertouch/surface.ts')
      if(current!==generation||!active)return
      surface=new module.WaterSurface(stage,video);surface.setMirror(mirror);surface.markers=markers;surface.setStrength(strength)
      media.getVideoTracks()[0]?.addEventListener('ended',()=>{if(current!==generation)return;stop();error('카메라 연결이 종료되었습니다. 다시 시작해 주세요.')},{once:true})
      busy=false;entry.hidden=true;root.dataset.state='tracking';cameraButton.textContent='카메라 끄기';flipButton.disabled=false;status('손 추적 모델 준비 중…')
      const trackingWorker=new Worker(new URL('./watertouch/hand-worker.ts',import.meta.url),{type:'module'});worker=trackingWorker
      trackingWorker.onmessage=(event:MessageEvent)=>{
        if(current!==generation)return
        if(event.data.type==='ready'){clearTimeout(loadTimer);ready=true;root.dataset.state='live';status('양손을 카메라에 비춰 주세요')}
        else if(event.data.type==='result'){
          inFlight=false;lastResult=performance.now();const hands=event.data.hands as TrackedHand[]
          const result=tracker.update(hands,video.videoWidth/video.videoHeight,stage.clientWidth/stage.clientHeight,mirror,lastResult)
          vortices.track(result.tips,lastResult,stage.clientWidth/stage.clientHeight);surface?.setTips(result.tips);surface?.disturb(result.strokes);counts(hands.length,result.tips.length);status(hands.length?'손끝 추적 중':'양손을 카메라에 비춰 주세요')
        }else if(event.data.type==='error'){console.warn('WaterTouch MediaPipe:',event.data.message);trackingError('손 추적 모델을 불러오지 못했습니다. 카메라를 다시 시작해 주세요.')}
      }
      trackingWorker.onerror=event=>{event.preventDefault();if(current===generation)trackingError('이 브라우저에서 손 추적을 시작하지 못했습니다. 최신 Chrome 또는 Safari에서 다시 시도해 주세요.')}
      const base=new URL(import.meta.env.BASE_URL,location.href).href
      trackingWorker.postMessage({type:'init',base});loadTimer=window.setTimeout(()=>{if(current===generation&&!ready)trackingError('손 추적 준비 시간이 길어지고 있습니다. 카메라를 다시 시작해 주세요.')},35000)
      last=performance.now();raf=requestAnimationFrame(frame)
    }catch(reason){
      if(current!==generation)return
      stop();error(cameraError(reason));status('카메라를 확인해 주세요')
    }
  }
  function frame(time:number){
    raf=0;if(!active||!surface||!stream||document.hidden)return
    const dt=(time-last)/1000,whirls=vortices.step(dt);surface.setVortices(whirls);root.dataset.vortices=String(whirls.length)
    surface.render(dt);last=time
    if(ready&&!inFlight&&worker&&video.readyState>=2&&video.currentTime!==lastVideoTime&&time-lastCapture>45){
      inFlight=true;lastCapture=time;lastVideoTime=video.currentTime
      const current=generation,receiver=worker,width=Math.min(640,video.videoWidth),height=Math.round(width*video.videoHeight/video.videoWidth)
      void createImageBitmap(video,{resizeWidth:width,resizeHeight:height}).then(bitmap=>{
        if(current!==generation||receiver!==worker||!ready){bitmap.close();return}
        receiver.postMessage({type:'frame',bitmap,time},[bitmap])
      }).catch(reason=>{if(current===generation){console.warn(reason);trackingError('카메라 프레임을 처리하지 못했습니다. 카메라를 다시 시작해 주세요.')}})
    }
    if(lastResult&&time-lastResult>750){surface.setTips([]);counts(0,0);tracker.reset();vortices.release();lastResult=0}
    raf=requestAnimationFrame(frame)
  }
  cameraButton.addEventListener('click',()=>{if(root.dataset.state==='error')void start();else if(stream||busy)stop();else void start()})
  startButton.addEventListener('click',()=>void start())
  flipButton.addEventListener('click',()=>{facing=facing==='user'?'environment':'user';mirror=facing==='user';$<HTMLButtonElement>('.water-mirror').setAttribute('aria-pressed',String(mirror));void start()})
  $<HTMLButtonElement>('.water-mirror').addEventListener('click',event=>{mirror=!mirror;(event.currentTarget as HTMLButtonElement).setAttribute('aria-pressed',String(mirror));tracker.reset();vortices.reset();surface?.setTips([]);surface?.setMirror(mirror)})
  $<HTMLButtonElement>('.water-dots').addEventListener('click',event=>{markers=!markers;(event.currentTarget as HTMLButtonElement).setAttribute('aria-pressed',String(markers));if(surface)surface.markers=markers})
  $<HTMLButtonElement>('.water-clear').addEventListener('click',()=>{surface?.clear();tracker.reset();vortices.reset();root.dataset.vortices='0'})
  $<HTMLInputElement>('.water-strength input').addEventListener('input',event=>{strength=Number((event.target as HTMLInputElement).value);surface?.setStrength(strength)})
  function pointer(event:PointerEvent){
    if(!surface||mouse?.id!==event.pointerId)return
    const rect=stage.getBoundingClientRect(),x=(event.clientX-rect.left)/rect.width,y=(event.clientY-rect.top)/rect.height
    surface.disturb([{x,y,px:mouse.x,py:mouse.y,force:.6}]);mouse={id:event.pointerId,x,y}
  }
  stage.addEventListener('pointerdown',event=>{if(!surface||event.button!==0)return;const rect=stage.getBoundingClientRect();mouse={id:event.pointerId,x:(event.clientX-rect.left)/rect.width,y:(event.clientY-rect.top)/rect.height};stage.setPointerCapture(event.pointerId);pointer(event)})
  stage.addEventListener('pointermove',pointer);for(const name of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(name,()=>mouse=undefined)
  addEventListener('resize',()=>{tracker.reset();vortices.reset();surface?.setVortices([]);surface?.setTips([])})
  video.addEventListener('resize',()=>{tracker.reset();vortices.reset();surface?.resize();surface?.setVortices([]);surface?.setTips([])})
  addEventListener('pagehide',stop)
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&active&&(stream||busy)){stop();status('카메라 일시 중지 · 다시 시작해 주세요')}})
  stop()
  return {activate(){active=true},deactivate(){active=false;stop()}}
}
