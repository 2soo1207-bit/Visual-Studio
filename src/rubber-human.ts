import './rubber-human/style.css'
import { RubberHuman } from './rubber-human/model.ts'
import { createRubberCamera } from './rubber-human/camera.ts'
import type { RubberRenderer } from './rubber-human/renderer.ts'

const elasticIcon='<svg viewBox="0 0 40 48" fill="none" aria-hidden="true"><path d="M13 4C4 9 8 19 5 26c-3 7 6 8 10 8 4 0 6 9 12 9 9 0 7-12 8-21 1-8-3-19-12-19-4 0-7 0-10 1Z" stroke="currentColor" stroke-width="1.6"/><path d="M15 17h.1M25 17h.1" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/><path d="M16 24q5 5 9 0" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>'
const pinchIcon='<svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><path d="M29 34V21c0-5-2-9-6-13-2-2-5-2-6 0-1 2 0 4 3 6l2 4c-5-4-10-2-10 3 0 4 5 4 7 7l1 6M22 18c4-2 8-1 8 4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="19" cy="17" r="6" stroke="currentColor" stroke-dasharray="2 3"/></svg>'

export function createRubberHumanRoom(root:HTMLElement){
  root.innerHTML=`<div class="rh-stage"></div><video class="rh-video" autoplay muted playsinline aria-hidden="true"></video>
    <header class="rh-header"><div class="rh-title">${elasticIcon}<div><h1>고무 인간</h1><small>RUBBER HUMAN</small></div></div><div class="rh-actions"><button class="rh-reset" type="button">원래대로</button><button class="rh-camera" type="button">카메라 켜기</button></div></header>
    <div class="rh-status" role="status"><span class="rh-state">카메라 대기 중</span><span class="rh-count">0 / 2 손</span></div>
    <div class="rh-entry"><div class="rh-entry-icon">${elasticIcon}</div><h2>얼굴을 집어<br>부드럽게 늘려 보세요.</h2><p>엄지와 검지를 맞대어 잡고,<br>손을 움직였다 놓아 보세요.</p><button class="rh-start" type="button">카메라 시작</button></div>
    <div class="rh-alert" role="alert" hidden></div>
    <footer class="rh-guide"><div class="rh-steps"><div>${pinchIcon}<p><strong>집기</strong><span>얼굴 위에서 Pinch</span></p></div><div><svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><path d="M8 11c5-6 10 2 15-4M7 20c9-8 15 9 26-3M8 29c9-3 14 10 24 3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg><p><strong>늘리기</strong><span>잡은 채로 움직이기</span></p></div><div>${elasticIcon}<p><strong>놓기</strong><span>손가락 벌려 되돌리기</span></p></div></div><span class="rh-note">양손으로 서로 다른 부분을 잡을 수 있어요.<br>마우스·터치 드래그도 가능해요.</span></footer><i class="rh-cursor" hidden></i><i class="rh-cursor" hidden></i>`
  const $=<T extends Element>(selector:string)=>root.querySelector<T>(selector)!
  const stage=$<HTMLElement>('.rh-stage'),video=$<HTMLVideoElement>('.rh-video'),entry=$<HTMLElement>('.rh-entry'),alert=$<HTMLElement>('.rh-alert'),button=$<HTMLButtonElement>('.rh-camera'),startButton=$<HTMLButtonElement>('.rh-start'),state=$<HTMLElement>('.rh-state'),cursors=[...root.querySelectorAll<HTMLElement>('.rh-cursor')]
  const model=new RubberHuman();let renderer:RubberRenderer|undefined,active=false,raf=0,last=0,cameraState='idle',pointer:{id:number;x:number;y:number}|undefined,rendererTask:Promise<void>|undefined
  const aspect=()=>root.clientWidth/root.clientHeight
  function showError(message:string){alert.textContent=message;alert.hidden=false}
  const camera=createRubberCamera(video,model,{enabled:()=>active,aspect,state:(value,text)=>{cameraState=value;root.dataset.state=value;state.textContent=text;button.textContent=value==='live'||value==='tracking'?'카메라 끄기':value==='loading'?'시작 취소':'카메라 켜기';entry.hidden=value==='live'||value==='tracking';startButton.disabled=value==='loading';startButton.textContent=value==='loading'?'준비 중…':'카메라 시작';alert.hidden=true},error:showError})
  async function prepare(){
    if(renderer)return
    if(rendererTask)return rendererTask
    rendererTask=(async()=>{const module=await import('./rubber-human/renderer.ts');if(active)renderer=new module.RubberRenderer(stage,video)})().finally(()=>{rendererTask=undefined})
    return rendererTask
  }
  async function start(){try{await prepare();if(active)await camera.start()}catch{showError('이 브라우저에서 그래픽 효과를 시작하지 못했습니다. WebGL을 지원하는 최신 브라우저에서 열어 주세요.')}}
  function resize(){if(!active||!root.clientWidth)return;pointer=undefined;camera.resize();renderer?.resize(root.clientWidth,root.clientHeight)}
  function frame(time:number){
    raf=0;if(!active||document.hidden)return
    const dt=(time-last)/1000;last=time;camera.frame(time)
    if(pointer)model.input([{id:99,point:{x:pointer.x,y:pointer.y},closed:true}],time)
    model.step(dt,time);renderer?.render(model,time)
    root.dataset.face=String(Boolean(model.pose));root.dataset.held=String(model.held);root.dataset.stretching=String(model.stretching);root.dataset.grips=String(model.grips.length)
    if(cameraState==='live')state.textContent=!model.pose?'얼굴이 화면에 보이도록 앉아 주세요.':model.held?'잡은 채로 움직여 보세요.':model.stretching?'탄력 있게 돌아오는 중':'얼굴 위에서 엄지와 검지를 맞대세요.'
    $<HTMLElement>('.rh-count').textContent=`${model.cursors.length} / 2 손`
    for(let i=0;i<2;i++){const hand=model.cursors[i],cursor=cursors[i]!;cursor.hidden=!hand||cameraState!=='live';if(hand){cursor.style.left=`${hand.point.x/aspect()*100}%`;cursor.style.top=`${hand.point.y*100}%`;cursor.dataset.closed=String(hand.closed);cursor.dataset.held=String(model.grips.some(g=>g.id===hand.id&&g.held))}}
    raf=requestAnimationFrame(frame)
  }
  function releasePointer(){if(!pointer)return;const id=pointer.id;pointer=undefined;model.input([],performance.now());model.grips.filter(g=>g.id===99).forEach(g=>{g.held=false;g.velocity={x:0,y:0}});if(stage.hasPointerCapture(id))stage.releasePointerCapture(id)}
  stage.addEventListener('pointerdown',event=>{if(pointer||event.button!==0||cameraState!=='live'||!model.pose)return;event.preventDefault();const rect=stage.getBoundingClientRect();pointer={id:event.pointerId,x:(event.clientX-rect.left)/rect.height,y:(event.clientY-rect.top)/rect.height};stage.setPointerCapture(event.pointerId);model.input([{id:99,point:pointer,closed:true}],performance.now())})
  stage.addEventListener('pointermove',event=>{if(pointer?.id!==event.pointerId)return;const rect=stage.getBoundingClientRect();pointer.x=(event.clientX-rect.left)/rect.height;pointer.y=(event.clientY-rect.top)/rect.height})
  stage.addEventListener('pointerup',releasePointer);stage.addEventListener('pointercancel',releasePointer);stage.addEventListener('lostpointercapture',releasePointer)
  button.addEventListener('click',()=>{if(camera.running){releasePointer();camera.stop()}else void start()});startButton.addEventListener('click',()=>void start())
  $<HTMLButtonElement>('.rh-reset').addEventListener('click',()=>{releasePointer();model.reset();renderer?.invalidate()})
  addEventListener('resize',resize)
  function activate(){if(active)return;active=true;last=performance.now();raf=requestAnimationFrame(frame);void start()}
  function deactivate(){active=false;releasePointer();cancelAnimationFrame(raf);raf=0;camera.stop();renderer?.dispose();renderer=undefined;cursors.forEach(cursor=>{cursor.hidden=true})}
  document.addEventListener('visibilitychange',()=>{if(document.hidden){releasePointer();camera.stop();cancelAnimationFrame(raf);raf=0}else if(active){last=performance.now();raf=requestAnimationFrame(frame)}})
  addEventListener('pagehide',()=>{camera.stop();renderer?.dispose();renderer=undefined})
  return{activate,deactivate}
}
