import './christmas/style.css'
import { ChristmasMagic } from './christmas/model.ts'
import { ChristmasRenderer } from './christmas/renderer.ts'
import { createChristmasCamera } from './christmas/camera.ts'
import { ChristmasAudio } from './christmas/audio.ts'
import { ChristmasRecording } from './christmas/recording.ts'

const guide=[['눈내리기','손바닥을 한 번 펴면 눈이 계속 내려요. 양손을 펴면 함박눈!'],['모자','머리 위 공간에서 검지로 큰 원을 그리세요.'],['선글라스','한쪽 눈 주변에서 검지로 작은 원을 그리세요.'],['수염','검지나 손바닥으로 턱 아래를 반복해 쓰다듬으세요.'],['브이','검지와 중지를 펴서 V! 뒤에 반짝이는 트리가 나타나요.'],['호호호','엄지만 위로 펴서 따봉을 잠깐 멈춰 보여 주세요.'],['눈덩이','검지를 접고 손가락을 둥글게 오므려 잠깐 쥐세요.'],['던지기','쥔 손을 카메라 쪽으로 빠르게 밀면서 활짝 펼치세요.']]

export function createChristmasRoom(root:HTMLElement){
  root.dataset.mode='santa'
  root.innerHTML=`
    <video class="cm-video" autoplay muted playsinline aria-label="내 카메라 미리보기"></video><canvas class="cm-canvas" aria-label="산타 만들기 인터랙티브 작업 공간"></canvas>
    <header class="cm-header"><div class="cm-wordmark"><span aria-hidden="true">✧</span> Christmas <i>Magic</i></div><div class="cm-actions"><button class="cm-record" type="button" aria-pressed="false" disabled>● 녹화</button><button class="cm-sound" type="button" aria-pressed="true" aria-label="음악·효과음 끄기">♫ <span>소리 켜짐</span></button><button class="cm-camera-button" type="button">카메라 켜기 ↗</button></div></header>
    <div class="cm-status" role="status"><i></i><span class="cm-status-text">카메라 대기 중</span><span class="cm-hand-count">0 / 2 HANDS</span><span class="cm-face-state"></span></div>
    <div class="cm-alert" role="alert" hidden></div>
    <div class="cm-face-guide" hidden><div class="cm-face-outline"></div><span>얼굴과 양손이 화면에 보이도록 앉아 주세요.</span></div>
    <div class="cm-live-footer"><details class="cm-guide" open><summary>손동작 안내 <span>＋</span></summary><div class="cm-guide-content">${guide.map(([name,description])=>`<div><strong>${name}</strong><span>${description}</span></div>`).join('')}</div></details><button class="cm-reset" type="button">다시 만들기 ↻</button></div>
  `
  const $=<T extends Element>(s:string)=>root.querySelector<T>(s)!
  const video=$<HTMLVideoElement>('.cm-video'),canvas=$<HTMLCanvasElement>('.cm-canvas'),alert=$<HTMLElement>('.cm-alert'),cameraButton=$<HTMLButtonElement>('.cm-camera-button')
  const model=new ChristmasMagic(),renderer=new ChristmasRenderer(canvas),audio=new ChristmasAudio()
  let active=false,raf=0,last=0,cameraState='idle',hasFace=false
  const recordButton=$<HTMLButtonElement>('.cm-record')
  const recording=new ChristmasRecording(canvas,()=>audio.createRecordingOutput(),(state,seconds)=>{
    root.dataset.recording=state;recordButton.setAttribute('aria-pressed',String(state==='recording'))
    recordButton.textContent=state==='recording'?`■ 종료 ${Math.floor(seconds/60).toString().padStart(2,'0')}:${(seconds%60).toString().padStart(2,'0')}`:state==='saving'?'저장 중…':'● 녹화'
    updateRecordButton()
  },message=>{alert.textContent=message;alert.hidden=false})
  function updateRecordButton(){recordButton.disabled=!recording.supported||recording.state==='saving'||(recording.state==='idle'&&cameraState!=='live');recordButton.title=recording.supported?'카메라와 효과·소리를 영상으로 저장':'이 브라우저는 녹화를 지원하지 않습니다.'}
  const camera=createChristmasCamera(video,model,{
    enabled:()=>active,
    state:(state,message)=>{cameraState=state;if(state!=='live')recording.stop();root.dataset.state=state;alert.hidden=true;cameraButton.textContent=state==='loading'||state==='tracking'?'시작 취소':state==='live'?'카메라 끄기':'카메라 켜기 ↗';$<HTMLElement>('.cm-status-text').textContent=message??(state==='live'?'손동작 인식 중':state==='error'?'카메라 확인 필요':'카메라 대기 중');updateRecordButton()},
    error:message=>{alert.textContent=message;alert.hidden=false},
  })
  model.onEvent=kind=>audio.play(kind)
  function resize(){if(!active)return;model.resize(root.clientWidth/root.clientHeight);renderer.resize(root.clientWidth,root.clientHeight);model.clearInput()}
  function update(){
    const m=model;root.dataset.hands=String(m.hands.length);root.dataset.face=String(Boolean(m.face));root.dataset.mask=String(m.snow.mask.width>0);root.dataset.beard=m.beard.toFixed(3);root.dataset.hat=String(m.hat);root.dataset.glasses=String(m.glasses);root.dataset.ho=String(m.hoCount);root.dataset.tree=String(m.tree);root.dataset.snow=String(m.snow.flakes.length);root.dataset.snowTarget=String(m.snow.target);root.dataset.landings=String(m.snow.landings);root.dataset.throws=String(m.snowballs.throws);root.dataset.hits=String(m.snowballs.hits);root.dataset.gripped=String([...m.snowballs.grips.values()].filter(g=>g.held).length);root.dataset.splats=String(m.snowballs.splats.length);root.dataset.complete=String(m.santaComplete);root.dataset.costumes=String(renderer.assetsReady);audio.setSantaComplete(active&&m.santaComplete&&cameraState==='live')
    $<HTMLElement>('.cm-hand-count').textContent=`${m.hands.length} / 2 HANDS`
    const face=Boolean(m.face)
    if(hasFace!==face){hasFace=face;$<HTMLElement>('.cm-face-state').textContent=face?'얼굴 인식됨':''}
    $<HTMLElement>('.cm-face-guide').hidden=!(cameraState==='live'&&!face)
  }
  function frame(time:number){raf=0;if(!active||document.hidden)return;const dt=Math.min(.25,(time-last)/1000);last=time;camera.frame(time);model.step(dt,time);renderer.render(model,video,time);recording.frame(time);update();raf=requestAnimationFrame(frame)}
  recordButton.addEventListener('click',()=>{if(recording.state==='recording')recording.stop();else if(cameraState==='live'){audio.unlock();recording.start()}})
  cameraButton.addEventListener('click',()=>{if(camera.running){camera.stop();audio.stop()}else{audio.unlock();void camera.start()}})
  $<HTMLButtonElement>('.cm-sound').addEventListener('click',()=>{audio.toggle();const b=$<HTMLButtonElement>('.cm-sound');b.setAttribute('aria-pressed',String(!audio.muted));b.setAttribute('aria-label',audio.muted?'음악·효과음 켜기':'음악·효과음 끄기');b.innerHTML=audio.muted?'♪ <span>소리 꺼짐</span>':'♫ <span>소리 켜짐</span>'})
  $<HTMLButtonElement>('.cm-reset').addEventListener('click',()=>{audio.stop();audio.unlock();model.reset();model.resize(root.clientWidth/root.clientHeight);audio.play('magic')})
  // Opening a direct URL can precede browser audio activation. A later explicit
  // interaction resumes audio without adding another start screen.
  root.addEventListener('pointerdown',()=>audio.unlock())
  root.addEventListener('keydown',()=>audio.unlock())
  function activate(){if(active)return;active=true;void audio.preload();void renderer.preload();audio.unlock();resize();$<HTMLDetailsElement>('.cm-guide').open=true;last=performance.now();raf=requestAnimationFrame(frame);void camera.start()}
  function deactivate(){recording.stop();active=false;cancelAnimationFrame(raf);raf=0;camera.stop();audio.stop()}
  addEventListener('resize',resize)
  document.addEventListener('visibilitychange',()=>{if(document.hidden){recording.stop();cancelAnimationFrame(raf);raf=0;camera.stop();audio.stop()}else if(active){last=performance.now();raf=requestAnimationFrame(frame)}})
  addEventListener('pagehide',()=>{recording.stop();camera.stop();audio.stop()})
  return{activate,deactivate}
}
