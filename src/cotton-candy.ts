import './cotton-candy/style.css'
import { CottonSimulation } from './cotton-candy/simulation.ts'
import { CottonHandTracker } from './cotton-candy/hands.ts'
import { CottonRenderer,PALETTES } from './cotton-candy/renderer.ts'
import type { TrackedHand } from './watertouch/tracking.ts'

export function createCottonCandyRoom(root:HTMLElement){
  root.innerHTML=`
    <video class="cotton-video" muted autoplay playsinline aria-hidden="true"></video><div class="cotton-wash"></div><div class="cotton-stage"></div>
    <header class="cotton-header"><div><p>CAMERA PLAYGROUND / 11</p><h1>Cotton <span>Candy</span><svg viewBox="0 0 48 60" fill="none" aria-hidden="true"><path d="m24 38 3 17" stroke="currentColor" stroke-width="2"/><path d="M13 37C-2 26 10 5 24 8c16-8 27 13 17 23-3 11-20 13-28 6Z" stroke="currentColor" stroke-width="1"/><path d="M13 30C4 20 18 8 29 16s10 20-2 20S9 21 21 20s15 11 4 10" stroke="currentColor" opacity=".5"/></svg></h1></div><div class="cotton-camera-actions"><button class="cotton-camera" type="button">카메라 시작 ↗</button><button class="cotton-flip" type="button" disabled>카메라 전환</button></div></header>
    <div class="cotton-entry"><span class="cotton-eyebrow">손끝으로 감는 설탕 실</span><h2>막대 주위를<br>빙글빙글.</h2><p>검지로 원을 그려 솜사탕을 만들고,<br>양손의 엄지와 검지로 집어 늘려 보세요.</p><button class="cotton-start" type="button">카메라 켜고 만들기 <span>↗</span></button><small>영상은 기기에서만 처리됩니다.</small></div>
    <div class="cotton-alert" role="alert" hidden></div>
    <div class="cotton-live-info"><span class="cotton-live-dot"></span><span class="cotton-status" role="status">카메라 대기 중</span><span class="cotton-tip-count">0 / 10 손끝</span></div>
    <div class="cotton-hint" aria-live="polite">검지로 막대를 중심으로 원을 그려 주세요.</div>
    <footer class="cotton-footer"><div class="cotton-colors" role="group" aria-label="설탕 실 색상">${PALETTES.map((p,i)=>`<button type="button" data-cotton-color="${i}" style="--cotton-color:${p.base}" aria-pressed="${i===0}" aria-label="${p.name}"><i></i><span>${p.label}</span></button>`).join('')}</div><div class="cotton-tools"><button class="cotton-markers" type="button" aria-pressed="true">손끝 표시</button><button class="cotton-finish" type="button" disabled>완성하기</button><button class="cotton-new" type="button" disabled>새로 만들기 <span>↻</span></button></div></footer>
    <div class="cotton-bottom"><span>MEDIAPIPE · 양손 10개 손끝</span><span class="cotton-orbits">0.0 바퀴</span><button class="cotton-mirror" type="button" aria-pressed="true">좌우 반전</button></div>
  `
  const $=<T extends Element>(selector:string)=>root.querySelector<T>(selector)!
  const stage=$<HTMLElement>('.cotton-stage'),video=$<HTMLVideoElement>('.cotton-video'),entry=$<HTMLElement>('.cotton-entry'),alert=$<HTMLElement>('.cotton-alert')
  const camera=$<HTMLButtonElement>('.cotton-camera'),start=$<HTMLButtonElement>('.cotton-start'),flip=$<HTMLButtonElement>('.cotton-flip'),finish=$<HTMLButtonElement>('.cotton-finish'),fresh=$<HTMLButtonElement>('.cotton-new')
  const model=new CottonSimulation(),tracker=new CottonHandTracker()
  let renderer:CottonRenderer|undefined,worker:Worker|undefined,stream:MediaStream|undefined,active=false,busy=false,ready=false,inFlight=false
  let generation=0,raf=0,last=0,lastVideo=-1,lastCapture=0,lastResult=0,timer=0,mirror=true,markers=true,facing:'user'|'environment'='user',hint='',noticeUntil=0,tearCount=0
  function status(text:string){$<HTMLElement>('.cotton-status').textContent=text}
  function count(hands:number,fingers:number){root.dataset.hands=String(hands);root.dataset.fingertips=String(fingers);$<HTMLElement>('.cotton-tip-count').textContent=`${fingers} / 10 손끝`}
  function showError(text:string){alert.textContent=text;alert.hidden=false;root.dataset.state='error';status('카메라 연결을 확인해 주세요')}
  function stopCamera(){
    generation++;busy=false;ready=false;inFlight=false;clearTimeout(timer);worker?.terminate();worker=undefined
    stream?.getTracks().forEach(track=>track.stop());stream=undefined;video.pause();video.srcObject=null
    root.dataset.state='idle';entry.hidden=false;alert.hidden=true;camera.textContent='카메라 시작 ↗';start.disabled=false;start.textContent='카메라 켜고 만들기 ↗';flip.disabled=true
    tracker.reset();model.release();count(0,0);lastVideo=-1;lastCapture=0;lastResult=0;status('카메라 대기 중')
  }
  function trackingError(){
    clearTimeout(timer);worker?.terminate();worker=undefined;ready=false;inFlight=false;tracker.reset();model.release();count(0,0)
    showError('손 추적을 시작하지 못했습니다. 카메라를 다시 시작해 주세요.');camera.textContent='다시 시작 ↗'
  }
  async function startCamera(){
    if(!active||busy)return
    stopCamera();const current=++generation;busy=true;root.dataset.state='loading';camera.textContent='시작 취소';start.disabled=true;start.textContent='카메라 준비 중…';status('카메라 연결 중')
    try{
      if(!isSecureContext||!navigator.mediaDevices?.getUserMedia)throw new Error('카메라는 localhost 또는 HTTPS에서 사용할 수 있습니다. 이 컴퓨터에서는 localhost 주소로 접속해 주세요.')
      const media=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:facing},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30,max:30}}})
      if(current!==generation||!active){media.getTracks().forEach(t=>t.stop());return}
      stream=media;video.srcObject=media;await video.play();if(current!==generation||!active)return
      video.style.transform=mirror?'scaleX(-1)':'none'
      media.getVideoTracks()[0]?.addEventListener('ended',()=>{if(current!==generation)return;stopCamera();showError('카메라 연결이 종료되었습니다. 다시 시작해 주세요.')},{once:true})
      busy=false;entry.hidden=true;root.dataset.state='tracking';camera.textContent='카메라 끄기';flip.disabled=false;status('손 추적 준비 중…')
      const receiver=new Worker(new URL('./watertouch/hand-worker.ts',import.meta.url),{type:'module'});worker=receiver
      receiver.onmessage=(event:MessageEvent)=>{
        if(current!==generation)return
        if(event.data.type==='ready'){clearTimeout(timer);ready=true;root.dataset.state='live';status('양손을 카메라에 비춰 주세요')}
        else if(event.data.type==='result'){
          inFlight=false;lastResult=performance.now();const hands=event.data.hands as TrackedHand[],aspect=stage.clientWidth/stage.clientHeight
          model.input(tracker.update(hands,video.videoWidth/video.videoHeight,aspect,mirror,lastResult),lastResult)
          count(hands.length,model.hands.reduce((sum,h)=>sum+h.tips.length,0));status(hands.length?'손끝 추적 중':'양손을 카메라에 비춰 주세요')
        }else if(event.data.type==='error'){console.warn('Cotton Candy MediaPipe:',event.data.message);trackingError()}
      }
      receiver.onerror=event=>{event.preventDefault();if(current===generation)trackingError()}
      receiver.postMessage({type:'init',base:new URL(import.meta.env.BASE_URL,location.href).href})
      timer=window.setTimeout(()=>{if(current===generation&&!ready)trackingError()},35000)
    }catch(reason){
      if(current!==generation)return
      stopCamera();const name=reason instanceof DOMException?reason.name:''
      showError(name==='NotAllowedError'||name==='SecurityError'?'카메라 권한을 허용해 주세요. 주소창의 카메라 권한을 확인한 뒤 다시 시작할 수 있습니다.':name==='NotFoundError'?'연결된 카메라를 찾지 못했습니다.':name==='NotReadableError'?'다른 앱에서 카메라를 사용 중인지 확인해 주세요.':reason instanceof Error?reason.message:'카메라를 다시 시작해 주세요.')
    }
  }
  function updateUI(now:number){
    root.dataset.turns=model.turns.toFixed(2);root.dataset.fullness=model.fullness.toFixed(3);root.dataset.grabs=String(model.grabs.size);root.dataset.tears=String(model.tears);root.dataset.fibers=String(model.fibers.length);root.dataset.finished=String(model.finished)
    finish.disabled=model.fullness<=.015||model.finished;fresh.disabled=model.fibers.length===0&&model.flakes.length===0
    $<HTMLElement>('.cotton-orbits').textContent=`${model.turns.toFixed(1)} 바퀴${model.finished?' · 완성':''}`
    if(model.tears>tearCount){tearCount=model.tears;noticeUntil=now+2300}
    const text=now<noticeUntil?'실이 끊어졌어요. 손을 펴고 다시 집어 보세요.':model.grabs.size===2?'양손을 벌리면 실이 늘어나요. 더 벌리면 끊어집니다.':model.grabs.size===1?'잡은 손을 움직여 보세요. 반대쪽도 집을 수 있어요.':model.finished?'엄지와 검지로 양쪽을 집어 늘려 보세요.':model.fullness>=.9?'풍성하게 완성됐어요. 완성하기를 눌러 집어 보세요.':model.fullness>.015?'계속 감거나, 엄지와 검지로 솜사탕을 집어 보세요.':'검지로 막대를 중심으로 원을 그려 주세요.'
    if(text!==hint){hint=text;$<HTMLElement>('.cotton-hint').textContent=text}
  }
  function frame(time:number){
    raf=0;if(!active||!renderer||document.hidden)return
    model.step((time-last)/1000,time);last=time;renderer.render(model,time);updateUI(time)
    if(ready&&!inFlight&&worker&&video.readyState>=2&&video.currentTime!==lastVideo&&time-lastCapture>45){
      inFlight=true;lastVideo=video.currentTime;lastCapture=time;const current=generation,receiver=worker,width=Math.min(640,video.videoWidth),height=Math.round(width*video.videoHeight/video.videoWidth)
      void createImageBitmap(video,{resizeWidth:width,resizeHeight:height}).then(bitmap=>{if(current!==generation||receiver!==worker||!ready){bitmap.close();return}receiver.postMessage({type:'frame',bitmap,time},[bitmap])}).catch(reason=>{if(current===generation){console.warn(reason);trackingError()}})
    }
    if(lastResult&&time-lastResult>750){tracker.reset();model.release();count(0,0);lastResult=0}
    raf=requestAnimationFrame(frame)
  }
  function resize(){if(!active)return;model.resize(stage.clientWidth/stage.clientHeight);tracker.reset();renderer?.resize()}
  camera.addEventListener('click',()=>{if(root.dataset.state==='error')void startCamera();else if(stream||busy)stopCamera();else void startCamera()})
  start.addEventListener('click',()=>void startCamera())
  flip.addEventListener('click',()=>{facing=facing==='user'?'environment':'user';mirror=facing==='user';$<HTMLElement>('.cotton-mirror').setAttribute('aria-pressed',String(mirror));void startCamera()})
  $<HTMLElement>('.cotton-mirror').addEventListener('click',event=>{mirror=!mirror;(event.currentTarget as HTMLElement).setAttribute('aria-pressed',String(mirror));video.style.transform=mirror?'scaleX(-1)':'none';tracker.reset();model.release()})
  $<HTMLElement>('.cotton-markers').addEventListener('click',event=>{markers=!markers;(event.currentTarget as HTMLElement).setAttribute('aria-pressed',String(markers));if(renderer)renderer.markers=markers})
  finish.addEventListener('click',()=>model.finish())
  fresh.addEventListener('click',()=>{model.reset();tracker.reset();tearCount=0;noticeUntil=0})
  for(const button of root.querySelectorAll<HTMLButtonElement>('[data-cotton-color]'))button.addEventListener('click',()=>{model.color=Number(button.dataset.cottonColor);for(const other of root.querySelectorAll('[data-cotton-color]'))other.setAttribute('aria-pressed',String(other===button))})
  addEventListener('resize',resize);video.addEventListener('resize',()=>{tracker.reset();model.release()})
  addEventListener('pagehide',stopCamera)
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&active){stopCamera();cancelAnimationFrame(raf);raf=0}else if(active&&!raf){last=performance.now();raf=requestAnimationFrame(frame)}})
  stopCamera()
  return {activate(){active=true;renderer??=new CottonRenderer(stage);renderer.markers=markers;resize();last=performance.now();if(!raf)raf=requestAnimationFrame(frame)},deactivate(){active=false;stopCamera();cancelAnimationFrame(raf);raf=0;renderer?.dispose();renderer=undefined}}
}
