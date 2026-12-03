import './human-pacman/style.css'
import { HumanPacmanGame } from './human-pacman/model.ts'
import { createPacmanCamera } from './human-pacman/camera.ts'
import { PacmanRenderer,debugText } from './human-pacman/renderer.ts'
import { PacmanAudio } from './human-pacman/audio.ts'
import { spriteSvg } from './human-pacman/graphics.ts'

const BEST_KEY='human-pacman-best-v1'
const itemLegend=([['dot','10 PT'],['cherry','30 PT'],['jelly','50 PT'],['ghost','−60 PT']] as const).map(([kind,label])=>`<div class="hp-legend-item hp-legend-${kind}">${spriteSvg(kind)}<span>${label}</span></div>`).join('')
export function createHumanPacmanRoom(root:HTMLElement){
  root.innerHTML=`<video class="hp-video" autoplay muted playsinline aria-label="좌우 반전된 실시간 카메라 영상"></video><div class="hp-vignette" aria-hidden="true"></div><canvas class="hp-canvas" aria-hidden="true"></canvas><div class="hp-crt" aria-hidden="true"></div><div class="hp-frame" aria-hidden="true"></div>
    <header class="hp-header"><h1><span>HUMAN</span>PAC-MAN</h1><div class="hp-stats" aria-label="게임 상태"><div><span>SCORE</span><strong class="hp-score">000000</strong></div><div class="hp-clock"><span>TIME</span><strong class="hp-time">60</strong></div><div><span>COMBO</span><strong class="hp-combo">×0</strong></div></div></header>
    <div class="hp-landing hp-card"><div class="hp-tag">FACE-OPERATED ARCADE</div><h2>HUMAN<br><span>PAC-MAN</span></h2><div class="hp-item-legend" aria-label="점 10점, 체리 30점, 보너스 50점, 유령 60점 감점">${itemLegend}</div><p>입을 벌려 먹이를 잡고,<br>입을 다물어 점수를 획득하세요.</p><div class="hp-instructions"><span><b>01</b> 입 벌리기</span><span><b>02</b> 먹이 포착</span><span><b>03</b> 입 다물기</span></div><button class="hp-play" type="button" aria-label="60초 게임 시작" disabled>LOADING</button><div class="hp-connection" role="status">카메라 권한을 허용해 주세요.</div></div>
    <div class="hp-pause" role="status" hidden><span aria-hidden="true">Ⅱ</span><div>PAUSED<small>얼굴을 화면에 보여 주세요.</small></div></div>
    <div class="hp-result hp-card" role="dialog" aria-modal="true" aria-labelledby="hp-result-title" hidden><div class="hp-tag">ROUND COMPLETE</div><h2 id="hp-result-title">GAME OVER</h2><div class="hp-score-label">FINAL SCORE</div><div class="hp-final">0</div><dl><div><dt>HIGH SCORE</dt><dd class="hp-best">0</dd></div><div><dt>MAX COMBO</dt><dd class="hp-max-combo">0</dd></div></dl><button class="hp-replay" type="button" aria-label="다시 시작">PLAY AGAIN</button></div>
    <footer class="hp-controls"><label class="hp-debug-toggle"><input type="checkbox" class="hp-debug"> LIP DEBUG</label><div><button class="hp-sound" type="button" aria-pressed="false" aria-label="사운드 켜기·끄기">SOUND ON</button><button class="hp-camera" type="button">CANCEL</button></div></footer><pre class="hp-debug-readout" hidden aria-live="off"></pre><div class="hp-error" role="alert" hidden></div>`
  const $=<T extends Element>(selector:string)=>root.querySelector<T>(selector)!
  const video=$<HTMLVideoElement>('.hp-video'),landing=$<HTMLElement>('.hp-landing'),play=$<HTMLButtonElement>('.hp-play'),replay=$<HTMLButtonElement>('.hp-replay'),result=$<HTMLElement>('.hp-result'),pause=$<HTMLElement>('.hp-pause'),error=$<HTMLElement>('.hp-error'),cameraButton=$<HTMLButtonElement>('.hp-camera'),connection=$<HTMLElement>('.hp-connection'),debug=$<HTMLInputElement>('.hp-debug'),readout=$<HTMLElement>('.hp-debug-readout')
  const game=new HumanPacmanGame(),renderer=new PacmanRenderer($<HTMLCanvasElement>('.hp-canvas')),audio=new PacmanAudio()
  let active=false,raf=0,cameraState='idle',wasOver=false
  try{const best=Number(localStorage.getItem(BEST_KEY));if(Number.isFinite(best)&&best>=0)game.best=best}catch{/* Best scores are optional when storage is blocked. */}
  const camera=createPacmanCamera(video,{enabled:()=>active,aspect:()=>root.clientWidth/root.clientHeight,state:value=>{cameraState=value;root.dataset.camera=value;error.hidden=true;cameraButton.textContent=value==='loading'?'CANCEL':value==='live'||value==='tracking'?'CAMERA OFF':'RECONNECT'},mouth:(mouth,time)=>game.observe(mouth,time),error:message=>{error.textContent=message;error.hidden=false}})
  function resize(){if(!active||!root.clientHeight)return;game.resize(root.clientWidth/root.clientHeight);camera.resize();renderer.resize(root.clientWidth,root.clientHeight)}
  function startRound(){if(!game.mouth||cameraState!=='live')return;audio.unlock();game.start(performance.now());wasOver=false;landing.hidden=true;result.hidden=true;root.dataset.phase='playing';cameraButton.focus({preventScroll:true})}
  function frame(time:number){
    raf=0;if(!active||document.hidden)return
    camera.frame(time);game.step(time);renderer.render(game,time,debug.checked)
    root.dataset.phase=game.phase;root.dataset.face=String(Boolean(game.mouth));root.dataset.paused=String(game.phase==='playing'&&game.paused);root.dataset.mouth=game.mouth?.open?'open':'closed';root.dataset.pending=String(Boolean(game.pending));root.dataset.score=String(game.score)
    $<HTMLElement>('.hp-score').textContent=(game.score<0?'-':'')+String(Math.abs(game.score)).padStart(game.score<0?5:6,'0');$<HTMLElement>('.hp-time').textContent=String(Math.ceil(game.remaining)).padStart(2,'0');$<HTMLElement>('.hp-combo').textContent='×'+game.combo
    $<HTMLElement>('.hp-clock').classList.toggle('hp-hurry',game.remaining<=10&&game.phase==='playing')
    const canPlay=Boolean(game.mouth)&&cameraState==='live';play.disabled=!canPlay;replay.disabled=!canPlay
    play.textContent=canPlay?'PRESS START':cameraState==='error'||cameraState==='idle'?'CONNECT CAMERA':cameraState==='live'?'FACE NOT FOUND':'LOADING'
    connection.textContent=canPlay?'READY / 60 SECOND ROUND':cameraState==='loading'?'카메라 권한을 허용해 주세요.':cameraState==='tracking'?'Face Landmarker 준비 중…':cameraState==='live'?'얼굴 전체가 화면에 보이게 해 주세요.':'아래 카메라 버튼으로 다시 연결할 수 있어요.'
    pause.hidden=game.phase!=='playing'||!game.paused
    if(game.phase==='over'&&!wasOver){
      wasOver=true;landing.hidden=true;pause.hidden=true;result.hidden=false;$<HTMLElement>('.hp-final').textContent=String(game.score);$<HTMLElement>('.hp-best').textContent=String(game.best);$<HTMLElement>('.hp-max-combo').textContent='×'+game.maxCombo
      try{localStorage.setItem(BEST_KEY,String(game.best))}catch{/* The current best remains visible for this session. */}
      replay.focus({preventScroll:true})
    }
    while(game.events.length){const event=game.events.shift()!;audio.play(event,game.combo)}
    readout.hidden=!debug.checked;if(debug.checked)readout.textContent=debugText(game)
    raf=requestAnimationFrame(frame)
  }
  play.addEventListener('click',startRound);replay.addEventListener('click',startRound)
  cameraButton.addEventListener('click',()=>{if(camera.running)camera.stop();else void camera.start()})
  $<HTMLButtonElement>('.hp-sound').addEventListener('click',event=>{audio.muted=!audio.muted;const button=event.currentTarget as HTMLButtonElement;button.textContent=audio.muted?'SOUND OFF':'SOUND ON';button.setAttribute('aria-pressed',String(audio.muted));if(!audio.muted)audio.unlock()})
  addEventListener('resize',resize)
  function activate(){if(active)return;active=true;game.phase='ready';game.loseFace();game.foods=[];game.score=0;game.elapsed=0;game.combo=0;wasOver=false;landing.hidden=false;result.hidden=true;game.suspend(false,performance.now());resize();raf=requestAnimationFrame(frame);void camera.start()}
  function deactivate(){active=false;cancelAnimationFrame(raf);raf=0;camera.stop();game.suspend(true,performance.now());game.phase='ready';audio.dispose();pause.hidden=true;result.hidden=true}
  document.addEventListener('visibilitychange',()=>{if(!active)return;if(document.hidden){game.suspend(true,performance.now());camera.stop();cancelAnimationFrame(raf);raf=0}else{game.suspend(false,performance.now());raf=requestAnimationFrame(frame);void camera.start()}})
  addEventListener('pagehide',()=>{if(active){camera.stop();audio.dispose()}})
  return{activate,deactivate}
}
