import './park/style.css'
import { ParkMusic } from './park/music.ts'
import { SHOP, parkLighting, RIDES, nearestRide } from './park/shared.ts'
import type { ParkSnapshot, RideId } from './park/shared.ts'
import type { ParkRenderer } from './park/renderer.ts'

type Session = { id: string; token: string; snapshot: ParkSnapshot }
export function createParkRoom(root: HTMLElement) {
  root.innerHTML = `
    <div class="park-stage"></div><div class="park-labels" aria-hidden="true"></div>
    <header class="park-header"><div class="park-title"><span>MAGIC CASTLE · ADVENTURE</span><h1>놀이공원<span class="park-flower" aria-hidden="true">✿</span></h1><div class="park-presence"><i></i><span class="park-connection">입장 전</span><span class="park-people">0명</span></div></div>
      <div class="park-tools"><button class="park-map" type="button" aria-pressed="true">전체 지도</button><button class="park-first-person" type="button" aria-pressed="false">1인칭</button><button class="park-music" type="button" aria-pressed="true">♪ 음악 끄기</button><button class="park-invite" type="button">초대 링크</button><button class="park-exit" type="button" hidden>나가기</button></div>
    </header>
    <div class="park-entry"><form class="park-entry-card"><span class="park-entry-mark" aria-hidden="true">✿</span><h2>놀이공원 입장</h2><label for="park-nickname">닉네임</label><input id="park-nickname" name="nickname" maxlength="12" autocomplete="nickname" placeholder="1~12자" required><button type="submit" class="park-enter">입장하기 <span aria-hidden="true">↗</span></button><p>새로운 옷으로 입장해요. 간식은 매점에서 골라 주세요.</p><div class="park-entry-error" role="alert"></div></form></div>
    <div class="park-loading" role="status">3D 지도를 준비하고 있습니다.</div>
    <div class="park-ride-strip" aria-label="놀이기구 선택">${RIDES.map((ride, i) => `<button type="button" data-park-ride="${ride.id}" style="--ride-color:${ride.color}"><span class="park-ride-number">0${i+1}</span><span>${ride.name}</span><small>0 / ${ride.seats}</small></button>`).join('')}</div>
    <div class="park-gift" hidden></div><div class="park-boarding" hidden><span class="park-nearby">가까운 놀이기구</span><strong class="park-ride-name">회전목마</strong><button class="park-board" type="button">탑승하기</button><span class="park-boarding-note"></span><div class="park-cup-help" hidden><p><kbd>SPACE</kbd>를 빠르게 연타하세요!<br>내가 탄 컵만 더 빠르게 돌아요.<br>모바일에서는 아래 버튼을 연타하세요.</p><button type="button" class="park-boost" aria-pressed="false">연타해서 초고속 회전</button><output class="park-speed">1.0×</output></div></div>
    <div class="park-joystick" role="group" aria-label="캐릭터 이동 조이스틱"><div class="park-stick-base"><span class="park-stick-hint" aria-hidden="true">↑</span><div class="park-stick-knob"></div></div><span>이동</span></div>
    <div class="park-key-guide"><span>↑</span><span>←</span><span>↓</span><span>→</span><small>방향키로 이동</small></div>
    <details class="park-chat" hidden><summary>채팅 <span class="park-chat-count"></span></summary><div class="park-chat-log" role="log" aria-live="polite" aria-label="방문자 채팅"></div><form class="park-chat-form"><input class="park-chat-input" aria-label="채팅 메시지" placeholder="메시지 입력" maxlength="120" autocomplete="off"><button type="submit">전송</button></form><p class="park-chat-error" role="status"></p></details>
    <span class="park-lighting"></span><button type="button" class="park-shop-open" hidden>매점 · 간식 고르기</button>
    <dialog class="park-shop-dialog" aria-labelledby="park-shop-title"><button class="park-shop-close" type="button" aria-label="매점 대화 닫기">×</button><span class="park-shop-speaker">매점 직원</span><h2 id="park-shop-title">어떤 거 드릴까요?</h2><p class="park-shop-reply" role="status">마음에 드는 간식을 하나 골라 주세요.</p><div class="park-snack-options"><button type="button" data-snack="churros"><span aria-hidden="true">🥨</span>츄러스<small>바삭하고 달콤하게</small></button><button type="button" data-snack="cotton"><span aria-hidden="true">🍭</span>솜사탕<small>폭신폭신 달콤하게</small></button></div><button class="park-shop-done" type="button" hidden>고마워요!</button></dialog>
    <p class="park-look-hint" hidden>드래그: 둘러보기 · ← →: 방향 전환 · ↑ ↓: 전후 이동</p>
    <p class="park-message" role="status" aria-live="polite" hidden></p>
    <dialog class="park-invite-dialog" aria-labelledby="park-invite-title"><button class="park-invite-close" type="button" aria-label="초대 링크 닫기">×</button><h2 id="park-invite-title">함께 입장하기</h2><p>같은 Wi-Fi에서 아래 주소로 접속하세요.</p><label for="park-invite-url">놀이공원 주소</label><input id="park-invite-url" readonly><select class="park-addresses" aria-label="네트워크 주소 선택" hidden></select><button class="park-copy" type="button">링크 복사</button><p class="park-copy-status" role="status"></p></dialog>
  `
  const $ = <T extends Element>(selector: string) => root.querySelector<T>(selector)!
  const entry = $<HTMLElement>('.park-entry'), form = $<HTMLFormElement>('.park-entry-card'), loading = $<HTMLElement>('.park-loading')
  const invite = $<HTMLDialogElement>('.park-invite-dialog'), nickname = $<HTMLInputElement>('#park-nickname')
  const board = $<HTMLButtonElement>('.park-board'), boarding = $<HTMLElement>('.park-boarding'), joystick = $<HTMLElement>('.park-joystick')
  let active = false, view: ParkRenderer | undefined, initializing = false, raf = 0, lastTime = 0, stream: EventSource | null = null
  let session: Session | null = null, snapshot: ParkSnapshot = { now: Date.now(), players: [] }, connected = false, selectedRide: RideId | null = null
  let joystickInput = { x: 0, z: 0 }, lastSent = 0, lastInput = '', sequence = 0, actionPending = false, messageTimer = 0, joinPending = false
  let inputTimer: ReturnType<typeof setInterval> | undefined, heartbeatTimer: ReturnType<typeof setInterval> | undefined
  let spinHeld=false, spinTimer=0, shopDismissed=false, shopPending=false
  const keys = new Set<string>(), keyNames = ['ArrowUp','ArrowLeft','ArrowDown','ArrowRight']
  const guideKeys = [...root.querySelectorAll<HTMLElement>('.park-key-guide>span')]
  const music=new ParkMusic(),musicButton=$<HTMLButtonElement>('.park-music')
  function updateMusic(){musicButton.setAttribute('aria-pressed',String(music.enabled));musicButton.textContent=music.enabled?'♪ 음악 끄기':'♪ 음악 켜기'}
  updateMusic();musicButton.addEventListener('click',()=>{music.toggle();updateMusic()})
  root.addEventListener('pointerdown',()=>{if(active)void music.unlock()})
  root.addEventListener('keydown',()=>{if(active)void music.unlock()})
  const shopDialog=$<HTMLDialogElement>('.park-shop-dialog')
  function openShop(){
    if(!session||shopDialog.open)return
    shopDismissed=true;stopInput();$<HTMLElement>('.park-shop-reply').textContent='마음에 드는 간식을 하나 골라 주세요.'
    $<HTMLElement>('.park-snack-options').hidden=false;$<HTMLElement>('.park-shop-done').hidden=true
    shopDialog.showModal()
  }
  $<HTMLButtonElement>('.park-shop-open').addEventListener('click',openShop)
  $<HTMLButtonElement>('.park-shop-close').addEventListener('click',()=>shopDialog.close())
  $<HTMLButtonElement>('.park-shop-done').addEventListener('click',()=>shopDialog.close())
  root.querySelectorAll<HTMLButtonElement>('[data-snack]').forEach(button=>button.addEventListener('click',async()=>{
    if(shopPending||!session)return;shopPending=true
    const buttons=[...root.querySelectorAll<HTMLButtonElement>('[data-snack]')];buttons.forEach(b=>b.disabled=true)
    try{await api('action',{type:'snack',item:button.dataset.snack});$<HTMLElement>('.park-shop-reply').textContent=(button.dataset.snack==='churros'?'츄러스':'솜사탕')+' 여기 있어요. 맛있게 드세요!';$<HTMLElement>('.park-snack-options').hidden=true;$<HTMLButtonElement>('.park-shop-done').hidden=false}catch(error){$<HTMLElement>('.park-shop-reply').textContent=error instanceof Error?error.message:'다시 골라 주세요.'}finally{shopPending=false;buttons.forEach(b=>b.disabled=false)}
  }))
  const myPlayer = () => snapshot.players.find(p => p.id === session?.id)
  function connection(text: string, online = false) { $<HTMLElement>('.park-connection').textContent = text; root.classList.toggle('is-connected', online) }
  function toast(text: string) {
    const message = $<HTMLElement>('.park-message'); message.textContent = text; message.hidden = false
    clearTimeout(messageTimer); messageTimer = window.setTimeout(() => message.hidden = true, 3200)
  }
  async function api<T = { ok: boolean }>(path: string, data?: unknown, token = session?.token) {
    const response = await fetch(`/api/park/${path}`, { method: data === undefined ? 'GET' : 'POST', headers: { ...(data === undefined ? {} : { 'Content-Type':'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(data === undefined ? {} : { body:JSON.stringify(data) }) })
    let result: unknown
    try { result = await response.json() } catch { throw new Error('놀이공원 서버에 연결할 수 없습니다. 실행 중인 놀이공원 주소를 확인해 주세요.') }
    if (!response.ok) { if (response.status === 401 && session) expire(); throw new Error(result && typeof result === 'object' && 'error' in result && typeof result.error === 'string' ? result.error : '연결하지 못했습니다.') }
    return result as T
  }
  function stopInput() { spinHeld=false;view?.movement(0,0);keys.clear(); joystickInput={x:0,z:0}; $<HTMLElement>('.park-stick-knob').style.transform='translate(-50%,-50%)'; guideKeys.forEach(k=>k.classList.remove('is-down')); sendInput(true) }
  function sendInput(force = false) {
    if (!session || !connected) return
    let x=joystickInput.x+Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')),z=joystickInput.z+Number(keys.has('ArrowDown'))-Number(keys.has('ArrowUp'))
    if (!active || document.hidden || invite.open || shopDialog.open) x=z=0
    if(myPlayer()?.ride){z=0;if(!view?.isFirstPerson())x=0}
    const movement=view?.movement(x,z);if(movement){x=movement.x;z=movement.z}
    const magnitude=Math.max(1,Math.hypot(x,z));x=Math.round(x/magnitude*100)/100;z=Math.round(z/magnitude*100)/100
    const text=`${x},${z}`,now=performance.now()
    if(!force&&now-lastSent<80)return
    if(!force&&text===lastInput&&now-lastSent<200)return
    lastInput=text;lastSent=now
    void api('action',{type:'move',x,z,seq:++sequence}).catch(()=>{if(session){connected=false;connection('다시 연결 중')}})
  }
  let lastChatKey=''
  function updateChat(){
    const messages=snapshot.messages??[],key=messages.map(m=>m.id).join(',')
    if(key===lastChatKey)return;lastChatKey=key
    const log=$<HTMLElement>('.park-chat-log'),nearBottom=log.scrollHeight-log.scrollTop-log.clientHeight<40
    log.replaceChildren(...messages.map(message=>{const row=document.createElement('div'),name=document.createElement('strong'),text=document.createElement('span');name.textContent=message.nickname;text.textContent=message.text;row.append(name,text);return row}))
    if(nearBottom)log.scrollTop=log.scrollHeight
    $<HTMLElement>('.park-chat-count').textContent=messages.length?String(messages.length):''
  }
  function updateUi() {
    $<HTMLElement>('.park-people').textContent=`${snapshot.players.length}명 · NPC ${snapshot.npcs?.length??0}`
    root.dataset.players=String(snapshot.players.length)
    for(const ride of RIDES){
      const count=snapshot.players.filter(p=>p.ride===ride.id).length
      const button=$<HTMLButtonElement>(`[data-park-ride="${ride.id}"]`)
      button.querySelector('small')!.textContent=`${count} / ${ride.seats}`
      button.setAttribute('aria-pressed',String(selectedRide===ride.id))
    }
    const me=myPlayer();boarding.hidden=!me;joystick.hidden=!me
    $<HTMLButtonElement>('.park-map').textContent=view?.isFirstPerson()?'전체 지도':view?.isFull()?'내 캐릭터':'전체 지도'
    $<HTMLButtonElement>('.park-map').setAttribute('aria-pressed',String(Boolean(view?.isFull()&&!view?.isFirstPerson())))
    $<HTMLElement>('.park-chat').hidden=!me
    updateChat()
    const lighting=parkLighting(snapshot.now)
    $<HTMLElement>('.park-lighting').textContent=`${lighting.night?'밤':'낮'} · ${new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',hour12:false}).format(lighting.nextChange)} 전환`
    $<HTMLButtonElement>('.park-first-person').disabled=!me
    $<HTMLButtonElement>('.park-first-person').setAttribute('aria-pressed',String(view?.isFirstPerson()??false))
    $<HTMLElement>('.park-look-hint').hidden=!me||!view?.isFirstPerson()
    root.dataset.view=view?.isFirstPerson()?'first-person':view?.isFull()?'map':'follow' 
    $<HTMLElement>('.park-gift').hidden=!me||me.outfit.accessory<0
    $<HTMLElement>('.park-cup-help').hidden=me?.ride!=='cups'
    if(me?.ride!=='cups')spinHeld=false
    $<HTMLButtonElement>('.park-boost').setAttribute('aria-pressed',String(spinHeld))
    $<HTMLOutputElement>('.park-speed').value=`${((snapshot.cups?.spins[Math.floor((me?.seat??0)/3)]?.speed??1.15)/1.15).toFixed(1)}×`
    if(!me)return
    $<HTMLElement>('.park-gift').textContent='내 간식 · '+['츄러스','솜사탕'][me.outfit.accessory]
    const shopDistance=Math.hypot(me.x-SHOP.entrance.x,me.z-SHOP.entrance.z),nearShop=!me.ride&&shopDistance<1.8
    $<HTMLButtonElement>('.park-shop-open').hidden=!nearShop
    if(shopDistance>2.6)shopDismissed=false
    if(nearShop&&!shopDialog.open&&!shopDismissed&&connected&&active&&!invite.open)openShop()
    root.dataset.x=me.x.toFixed(2);root.dataset.z=me.z.toFixed(2);root.dataset.ride=me.ride??''
    const nearest=nearestRide(me),ride=RIDES.find(r=>r.id===(me.ride??selectedRide))??nearest.ride
    const distance=Math.hypot(me.x-ride.boarding.x,me.z-ride.boarding.z),occupied=snapshot.players.filter(p=>p.ride===ride.id).length
    $<HTMLElement>('.park-ride-name').textContent=ride.name
    $<HTMLElement>('.park-nearby').textContent=me.ride?'함께 탑승 중':'놀이기구 입구'
    board.textContent=me.ride?'내리기':'탑승하기'
    board.disabled=!connected||actionPending||(!me.ride&&(distance>2.45||occupied>=ride.seats))
    $<HTMLElement>('.park-boarding-note').textContent=me.ride?`${occupied}명 · NPC ${snapshot.npcs?.filter(p=>p.ride===me.ride).length??0}명 탑승 중`:distance>2.45?`입구까지 ${Math.ceil(distance)}m`:occupied>=ride.seats?'다음 빈자리를 기다려 주세요':`빈자리 ${ride.seats-occupied}개`
    board.dataset.ride=ride.id
  }
  function disconnect(showEntry = true) {
    if(shopDialog.open)shopDialog.close();$<HTMLButtonElement>('.park-shop-open').hidden=true;shopDismissed=false
    const token=session?.token
    stopInput();stream?.close();stream=null;session=null;connected=false;snapshot={now:Date.now(),players:[]};selectedRide=null
    if(inputTimer)clearInterval(inputTimer);if(heartbeatTimer)clearInterval(heartbeatTimer)
    inputTimer=heartbeatTimer=undefined
    if(token)void fetch(`/api/park/leave?token=${encodeURIComponent(token)}`,{method:'POST',keepalive:true}).catch(()=>{})
    view?.clear();nickname.value='';entry.hidden=!showEntry;boarding.hidden=true;joystick.hidden=true;$<HTMLButtonElement>('.park-exit').hidden=true;connection('입장 전');updateUi()
  }
  function expire() { disconnect(); $<HTMLElement>('.park-entry-error').textContent='연결이 끝났습니다. 닉네임을 입력해 다시 입장해 주세요.' }
  function startStream() {
    if(!session)return
    stream?.close();stream=new EventSource(`/api/park/events?token=${encodeURIComponent(session.token)}`)
    stream.onopen=()=>{connected=true;connection('함께 노는 중',true);sendInput(true);updateUi()}
    stream.onmessage=event=>{
      try{snapshot=JSON.parse(event.data) as ParkSnapshot;if(!snapshot.players.some(p=>p.id===session?.id)){expire();return}view?.snapshot(snapshot);updateUi()}catch(error){console.error(error)}
    }
    stream.onerror=()=>{connected=false;stopInput();connection('다시 연결 중');updateUi()}
    stream.addEventListener('expired',expire)
    inputTimer=setInterval(()=>sendInput(),100)
    heartbeatTimer=setInterval(()=>{if(session)void api('action',{type:'heartbeat'}).then(()=>{if(session&&stream?.readyState===EventSource.OPEN){connected=true;connection('함께 노는 중',true);updateUi()}}).catch(()=>{if(session)connection('다시 연결 중')})},2000)
  }
  async function initialize() {
    if(view||initializing)return
    initializing=true;loading.hidden=false
    try{
      const module=await import('./park/renderer.ts');view=new module.ParkRenderer($<HTMLElement>('.park-stage'),$<HTMLElement>('.park-labels'));loading.hidden=true
      if(session){view.setLocal(session.id);view.snapshot(snapshot)}
      $<HTMLButtonElement>('.park-map').textContent=view.isFull()?'내 캐릭터':'전체 지도'
      $<HTMLButtonElement>('.park-map').setAttribute('aria-pressed',String(view.isFull()))
      resume()
    }catch(error){console.error(error);loading.textContent='3D 지도를 표시할 수 없습니다. WebGL 지원을 확인해 주세요.'}
    finally{initializing=false}
  }
  function animate(time:number){raf=0;if(!active||!view||document.hidden)return;view.render(Math.min(.1,(time-lastTime)/1000));lastTime=time;raf=requestAnimationFrame(animate)}
  function resume(){if(active&&view&&!raf&&!document.hidden){lastTime=performance.now();raf=requestAnimationFrame(animate)}}
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(joinPending||!nickname.value.trim())return
    joinPending=true;const submit=$<HTMLButtonElement>('.park-enter');submit.disabled=true;$<HTMLElement>('.park-entry-error').textContent=''
    try{
      const result=await api<Session>('join',{nickname:nickname.value.trim()},undefined)
      if(!active){void fetch(`/api/park/leave?token=${encodeURIComponent(result.token)}`,{method:'POST',keepalive:true}).catch(()=>{});return}
      session=result;snapshot=result.snapshot;sequence=0;entry.hidden=true;$<HTMLButtonElement>('.park-exit').hidden=false
      view?.setLocal(result.id);view?.snapshot(snapshot);$<HTMLButtonElement>('.park-map').textContent=view?.isFull()?'내 캐릭터':'전체 지도';$<HTMLButtonElement>('.park-map').setAttribute('aria-pressed',String(view?.isFull()??true));connection('연결 중');updateUi();startStream();view?.renderer.domElement.focus({preventScroll:true})
    }catch(error){$<HTMLElement>('.park-entry-error').textContent=error instanceof Error?error.message:'입장하지 못했습니다.'}
    finally{joinPending=false;submit.disabled=false}
  })
  $<HTMLButtonElement>('.park-exit').addEventListener('click',()=>{disconnect();nickname.value='';nickname.focus()})
  $<HTMLButtonElement>('.park-map').addEventListener('click',()=>{if(!view)return;stopInput();const full=view.toggleMap();$<HTMLButtonElement>('.park-map').setAttribute('aria-pressed',String(full));$<HTMLButtonElement>('.park-map').textContent=full?'내 캐릭터':'전체 지도';updateUi()})
  $<HTMLButtonElement>('.park-first-person').addEventListener('click',()=>{stopInput();view?.toggleFirstPerson();updateUi();view?.renderer.domElement.focus({preventScroll:true})})
  const chat=$<HTMLDetailsElement>('.park-chat'),chatInput=$<HTMLInputElement>('.park-chat-input')
  let composing=false,chatPending=false
  chatInput.addEventListener('compositionstart',()=>composing=true);chatInput.addEventListener('compositionend',()=>composing=false)
  chatInput.addEventListener('focus',stopInput)
  chatInput.addEventListener('keydown',event=>{if(event.key==='Enter'&&event.isComposing)event.preventDefault()})
  chat.addEventListener('toggle',()=>{if(chat.open)stopInput()})
  $<HTMLFormElement>('.park-chat-form').addEventListener('submit',async event=>{
    event.preventDefault();if(composing||chatPending||!session||!chatInput.value.trim())return
    const text=chatInput.value;chatPending=true
    try{await api('action',{type:'chat',text});if(chatInput.value===text)chatInput.value='';$<HTMLElement>('.park-chat-error').textContent=''}catch(error){$<HTMLElement>('.park-chat-error').textContent=error instanceof Error?error.message:'전송하지 못했습니다.'}finally{chatPending=false}
  })
  root.querySelectorAll<HTMLButtonElement>('[data-park-ride]').forEach(button=>button.addEventListener('click',()=>{selectedRide=button.dataset.parkRide as RideId;updateUi();if(!session)toast('닉네임을 입력하고 입장해 주세요.')}))
  board.addEventListener('click',async()=>{
    if(!session||actionPending)return;actionPending=true;stopInput();updateUi()
    try{await api('action',myPlayer()?.ride?{type:'leaveRide'}:{type:'board',ride:board.dataset.ride})}catch(error){toast(error instanceof Error?error.message:'탑승하지 못했습니다.')}
    finally{actionPending=false;updateUi();view?.renderer.domElement.focus({preventScroll:true})}
  })
  $<HTMLButtonElement>('.park-invite').addEventListener('click',async()=>{
    stopInput();invite.showModal();$<HTMLElement>('.park-copy-status').textContent=''
    const input=$<HTMLInputElement>('#park-invite-url');input.value=location.origin+location.pathname+'#park'
    try{
      const result=await api<{urls:string[]}>('info',undefined,undefined)
      const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname)
      const urls=local&&result.urls.length?result.urls:[input.value]
      input.value=urls[0]!;const addresses=$<HTMLSelectElement>('.park-addresses');addresses.replaceChildren();addresses.hidden=urls.length<2
      urls.forEach(url=>{const option=document.createElement('option');option.value=option.textContent=url;addresses.append(option)})
      if(local&&!result.urls.length)$<HTMLElement>('.park-copy-status').textContent='Wi-Fi 연결 후 네트워크 주소를 확인해 주세요.'
    }catch{$<HTMLElement>('.park-copy-status').textContent='놀이공원 서버 연결을 확인해 주세요.'}
  })
  $<HTMLSelectElement>('.park-addresses').addEventListener('change',()=>{$<HTMLInputElement>('#park-invite-url').value=$<HTMLSelectElement>('.park-addresses').value})
  $<HTMLButtonElement>('.park-invite-close').addEventListener('click',()=>invite.close())
  $<HTMLButtonElement>('.park-copy').addEventListener('click',async()=>{
    const input=$<HTMLInputElement>('#park-invite-url');let copied=false
    try{if(navigator.clipboard){await navigator.clipboard.writeText(input.value);copied=true}}catch{/* Fall back to selecting a local-network HTTP URL. */}
    if(!copied){input.focus();input.select();copied=document.execCommand('copy')}
    $<HTMLElement>('.park-copy-status').textContent=copied?'링크를 복사했습니다.':'주소를 길게 눌러 복사해 주세요.'
  })
  function tapSpin(){
    if(!session||!connected||myPlayer()?.ride!=='cups'||shopDialog.open||invite.open)return
    spinHeld=true;clearTimeout(spinTimer);$<HTMLButtonElement>('.park-boost').setAttribute('aria-pressed','true')
    spinTimer=window.setTimeout(()=>{spinHeld=false;$<HTMLButtonElement>('.park-boost').setAttribute('aria-pressed','false')},110)
    void api('action',{type:'spin'}).catch(error=>toast(error instanceof Error?error.message:'회전하지 못했습니다.'))
  }
  addEventListener('keydown',event=>{
    if(!active||!session||invite.open||shopDialog.open||(!keyNames.includes(event.code)&&event.code!=='Space'))return
    const target=event.target as HTMLElement;if(target.closest('.scene-tabs')||target.matches('input,textarea,select'))return
    if(event.code==='Space'){if(myPlayer()?.ride==='cups'){event.preventDefault();if(!event.repeat)tapSpin()}return}
    event.preventDefault();if(event.repeat)return;keys.add(event.code);guideKeys[keyNames.indexOf(event.code)]?.classList.add('is-down');sendInput(true)
  })
  addEventListener('keyup',event=>{if(event.code==='Space'){spinHeld=false;if(active)sendInput(true);return}if(!keyNames.includes(event.code))return;keys.delete(event.code);guideKeys[keyNames.indexOf(event.code)]?.classList.remove('is-down');if(active)sendInput(true)})
  const boostButton=$<HTMLButtonElement>('.park-boost')
  boostButton.addEventListener('pointerdown',event=>{if(event.button!==0)return;event.preventDefault();tapSpin()})
  boostButton.addEventListener('click',event=>{if(event.detail===0)tapSpin()})
  const base=$<HTMLElement>('.park-stick-base'),knob=$<HTMLElement>('.park-stick-knob');let pointer:number|null=null
  function pointerMove(event:PointerEvent){if(pointer!==event.pointerId)return;const rect=base.getBoundingClientRect(),radius=rect.width*.32;let x=event.clientX-rect.left-rect.width/2,z=event.clientY-rect.top-rect.height/2;const length=Math.hypot(x,z);if(length>radius){x*=radius/length;z*=radius/length}knob.style.transform=`translate(-50%,-50%) translate(${x}px,${z}px)`;joystickInput={x:x/radius,z:z/radius};sendInput()}
  base.addEventListener('pointerdown',event=>{if(!session||myPlayer()?.ride||event.button!==0)return;event.preventDefault();pointer=event.pointerId;base.setPointerCapture(pointer);pointerMove(event)})
  base.addEventListener('pointermove',pointerMove)
  const release=(event:PointerEvent)=>{if(pointer!==event.pointerId)return;pointer=null;joystickInput={x:0,z:0};knob.style.transform='translate(-50%,-50%)';sendInput(true)}
  base.addEventListener('pointerup',release);base.addEventListener('pointercancel',release);base.addEventListener('lostpointercapture',release)
  addEventListener('blur',stopInput)
  addEventListener('pagehide',()=>{if(session)disconnect()})
  document.addEventListener('visibilitychange',()=>{music.setActive(active&&!document.hidden);if(document.hidden){stopInput();cancelAnimationFrame(raf);raf=0}else resume()})
  joystick.hidden=true;updateUi()
  return {
    activate(){active=true;music.setActive(!document.hidden);void initialize();view?.resize();resume();if(session){view?.renderer.domElement.focus({preventScroll:true})}else nickname.focus({preventScroll:true})},
    deactivate(){active=false;music.setActive(false);stopInput();cancelAnimationFrame(raf);raf=0;if(session)disconnect();if(invite.open)invite.close()},
  }
}
