import './flower-leaf/style.css'
import { BotanicalSimulation } from './flower-leaf/simulation.ts'
import { createBotanicalCamera } from './flower-leaf/camera.ts'
import type { Mode,Vec } from './flower-leaf/simulation.ts'
import type { BotanicalRenderer } from './flower-leaf/renderer.ts'

export function createFlowerLeafRoom(root:HTMLElement){
  root.innerHTML=`
    <video class="fl-video" muted autoplay playsinline aria-hidden="true"></video><div class="fl-tint"></div><div class="fl-stage"></div><div class="fl-edge"></div>
    <header class="fl-header"><div><p>CAMERA PLAYGROUND / 12</p><h1>Flower <em>&</em> Leaf<span aria-hidden="true">✳</span></h1></div><div class="fl-camera-actions"><button class="fl-camera" type="button">카메라 켜기 ↗</button><button class="fl-flip" type="button" disabled aria-label="전면·후면 카메라 전환">카메라 전환</button></div></header>
    <div class="fl-camera-info"><i></i><span class="fl-status" role="status">카메라 대기 중</span><span class="fl-hands">0 / 2</span></div>
    <div class="fl-choose"><p>하나를 골라 시작하세요.</p><div class="fl-choice-list"><button type="button" data-fl-choose="flower"><span class="fl-choice-number">01</span><svg viewBox="0 0 50 60" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width=".8"><path d="M25 29q6 14 0 29"/>${Array.from({length:10},(_,i)=>`<ellipse cx="25" cy="12" rx="3.3" ry="10" transform="rotate(${i*36} 25 23)"/>`).join('')}<circle cx="25" cy="23" r="5"/></g></svg><strong>Flower</strong><span aria-hidden="true">↗</span></button><button type="button" data-fl-choose="leaf"><span class="fl-choice-number">02</span><svg viewBox="0 0 50 60" fill="none" stroke="currentColor" stroke-width=".8" aria-hidden="true"><path d="M25 58q-4-23 3-53M25 43C5 44 4 24 24 38M26 31C45 34 49 13 28 25M26 20C8 21 9 2 28 14"/></svg><strong>Leaf</strong><span aria-hidden="true">↗</span></button></div><small>카메라 영상은 기기에서만 처리됩니다.</small></div>
    <div class="fl-alert" role="alert" hidden></div>
    <footer class="fl-footer"><div class="fl-mode-buttons" role="group" aria-label="소재 선택"><button type="button" data-fl-mode="flower" aria-pressed="true">Flower</button><button type="button" data-fl-mode="leaf" aria-pressed="false">Leaf</button></div><div class="fl-gesture"><svg viewBox="0 0 40 30" fill="none" aria-hidden="true"><path d="m8 23 9-13c3-4 7 0 5 3l-4 6m0-1 7-3c4-1 5 4 2 6l-9 6m8-22 5-3m-2 9 6-1" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg><span>엄지와 검지로 집어 당겨 보세요.</span></div><button class="fl-replay" type="button">Replay <span>↻</span></button></footer>
    <div class="fl-bottom"><span>MEDIAPIPE · TWO HANDS</span><button class="fl-mirror" type="button" aria-pressed="true">좌우 반전</button><button class="fl-markers" type="button" aria-pressed="true">손끝 표시</button></div>
  `
  const $=<T extends Element>(selector:string)=>root.querySelector<T>(selector)!
  const stage=$<HTMLElement>('.fl-stage'),video=$<HTMLVideoElement>('.fl-video'),chooser=$<HTMLElement>('.fl-choose'),alert=$<HTMLElement>('.fl-alert'),cameraButton=$<HTMLButtonElement>('.fl-camera'),flip=$<HTMLButtonElement>('.fl-flip')
  const model=new BotanicalSimulation()
  let active=false,chosen=false,renderer:BotanicalRenderer|undefined,raf=0,last=0,creating=0,markers=true,weatherApplied=-1,finaleApplied=-1
  const camera=createBotanicalCamera(video,{
    enabled:()=>active,aspect:()=>stage.clientWidth/stage.clientHeight,
    hands:(hands,now)=>{model.input(hands,now);root.dataset.hands=String(hands.length);root.dataset.fingertips=String(hands.reduce((sum,h)=>sum+h.tips.length,0));$<HTMLElement>('.fl-hands').textContent=`${hands.length} / 2`},
    state:state=>{root.dataset.state=state;alert.hidden=true;cameraButton.textContent=state==='loading'?'시작 취소':state==='error'?'다시 시작 ↗':state==='idle'?'카메라 켜기 ↗':'카메라 끄기';flip.disabled=state!=='live'&&state!=='tracking';$<HTMLElement>('.fl-status').textContent=state==='loading'?'카메라 연결 중':state==='tracking'?'손 추적 준비 중':state==='live'?'손끝 추적 중':state==='error'?'카메라를 확인해 주세요':'카메라 대기 중'},
    error:message=>{alert.textContent=message;alert.hidden=false;cameraButton.textContent='다시 시작 ↗'},
  })
  function choose(mode:Mode){
    chosen=true;chooser.hidden=true;model.reset(mode);camera.reset();root.dataset.mode=mode
    for(const button of root.querySelectorAll<HTMLElement>('[data-fl-mode]'))button.setAttribute('aria-pressed',String(button.dataset.flMode===mode))
    if(!camera.running)void camera.start()
  }
  function update(){
    root.dataset.mode=model.mode;root.dataset.remaining=String(model.remaining);root.dataset.total=String(model.organs.length);root.dataset.removed=String(model.removed);root.dataset.grips=String(model.grips.size);root.dataset.weather=model.happy?'warm':'rain';root.dataset.ending=String(model.ending)
    if(Math.abs(model.weather-weatherApplied)>.004||Math.abs(model.celebration-finaleApplied)>.004){weatherApplied=model.weather;finaleApplied=model.celebration;root.style.setProperty('--fl-warm',model.weather.toFixed(3));root.style.setProperty('--fl-cold',(1-model.weather).toFixed(3));video.style.filter=`saturate(${.6+model.weather*.52}) brightness(${.64+model.weather*.42+model.celebration*.1}) sepia(${model.weather*.12})`;root.style.setProperty('--fl-finale',model.celebration.toFixed(3))}
  }
  function frame(time:number){raf=0;if(!active||!renderer||document.hidden)return;model.step((time-last)/1000,time);last=time;camera.frame(time);renderer.render(model,time);update();raf=requestAnimationFrame(frame)}
  async function activate(){
    active=true;const current=++creating
    try{
      const module=await import('./flower-leaf/renderer.ts');if(!active||current!==creating)return
      renderer??=new module.BotanicalRenderer(stage);renderer.markers=markers;model.resize(stage.clientWidth/stage.clientHeight);last=performance.now();if(!raf)raf=requestAnimationFrame(frame)
    }catch(reason){if(!active||current!==creating)return;alert.textContent=reason instanceof Error?reason.message:'입체 화면을 시작하지 못했습니다.';alert.hidden=false}
  }
  function deactivate(){active=false;creating++;camera.stop();cancelAnimationFrame(raf);raf=0;model.release();renderer?.dispose();renderer=undefined}
  for(const button of root.querySelectorAll<HTMLButtonElement>('[data-fl-choose],[data-fl-mode]'))button.addEventListener('click',()=>choose((button.dataset.flChoose??button.dataset.flMode) as Mode))
  cameraButton.addEventListener('click',()=>{if(root.dataset.state==='error')void camera.start();else if(camera.running)camera.stop();else void camera.start()})
  flip.addEventListener('click',()=>{model.release();camera.flip();$<HTMLElement>('.fl-mirror').setAttribute('aria-pressed',String(camera.mirrored))})
  $<HTMLElement>('.fl-replay').addEventListener('click',()=>{model.reset();camera.reset();alert.hidden=true})
  $<HTMLElement>('.fl-mirror').addEventListener('click',event=>{model.release();camera.toggleMirror();(event.currentTarget as HTMLElement).setAttribute('aria-pressed',String(camera.mirrored))})
  $<HTMLElement>('.fl-markers').addEventListener('click',event=>{markers=!markers;if(renderer)renderer.markers=markers;(event.currentTarget as HTMLElement).setAttribute('aria-pressed',String(markers))})
  function point(event:PointerEvent):Vec{const rect=stage.getBoundingClientRect();return {x:(event.clientX-rect.left)/rect.height,y:(event.clientY-rect.top)/rect.height}}
  const pointerId=(event:PointerEvent)=>-100-event.pointerId
  stage.addEventListener('pointerdown',event=>{if(!chosen||event.button!==0)return;event.preventDefault();model.pointerDown(pointerId(event),point(event));if(model.grips.has(pointerId(event)))stage.setPointerCapture(event.pointerId)})
  stage.addEventListener('pointermove',event=>model.pointerMove(pointerId(event),point(event)))
  for(const name of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(name,event=>model.pointerUp(pointerId(event as PointerEvent)))
  addEventListener('resize',()=>{if(active){model.resize(stage.clientWidth/stage.clientHeight);renderer?.resize();camera.reset()}})
  video.addEventListener('resize',()=>{model.release();camera.reset()})
  addEventListener('pagehide',()=>camera.stop())
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&active){camera.stop();model.release();cancelAnimationFrame(raf);raf=0}else if(active&&renderer&&!raf){last=performance.now();raf=requestAnimationFrame(frame)}})
  root.dataset.state='idle';root.dataset.mode='flower'
  return {activate,deactivate}
}
