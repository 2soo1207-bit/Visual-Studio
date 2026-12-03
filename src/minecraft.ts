import './minecraft/style.css'
import { MinecraftGame } from './minecraft/model.ts'
import { createMinecraftCamera } from './minecraft/camera.ts'
import { COLLECTION_KEY,COLLECTION_LIMIT,HITS_TO_COLLECT,loadCollection,thumbnail } from './minecraft/collection.ts'
import { loadMinecraftAssets } from './minecraft/assets.ts'
import { MinecraftHud } from './minecraft/hud.ts'
import type { MinecraftRenderer } from './minecraft/renderer.ts'

export function createMinecraftRoom(root:HTMLElement){
  const slots=(prefix:string)=>Array.from({length:9},(_,i)=>`<button type="button" data-slot="${i}" aria-label="${i+1}번 슬롯${i===0?' 다이아몬드 검':' 비어 있음'}" title="${i+1} · ${i===0?'다이아몬드 검':'비어 있음'}" ${prefix==='bag'&&i===0?'class="mc-sword-item"':''}></button>`).join('')
  root.innerHTML=`<div class="mc-stage" tabindex="0" role="button" aria-label="검 휘두르기. 화면을 클릭·터치하거나 Enter를 누르세요."></div><video class="mc-video" autoplay muted playsinline aria-hidden="true"></video>
    <header class="mc-header"><div><h1 class="mc-title">MineCraft</h1><div class="mc-state" role="status">카메라 대기 중</div></div><div class="mc-actions"><button class="mc-inventory-button" type="button" aria-expanded="false">인벤토리 <kbd>E</kbd></button><button class="mc-flip" type="button" disabled>후면 카메라</button><button class="mc-camera" type="button">카메라 켜기</button></div></header>
    <canvas class="mc-crosshair" aria-hidden="true"></canvas>
    <div class="mc-hud"><canvas class="mc-hud-canvas" aria-label="체력·방어력·허기와 현재 선택된 아이템"></canvas><div class="mc-slots" aria-label="빠른 인벤토리">${slots('hotbar')}</div></div>
    <div class="mc-hint">클릭·터치 공격 · 같은 대상 5회 명중 시 수집</div>
    <div class="mc-notice" role="status" hidden></div>
    <div class="mc-entry"><h2>MineCraft</h2><p>인물이나 사물을 중앙 십자가에 맞추고<br>5회 공격하면 인벤토리에 저장됩니다.</p><button class="mc-start" type="button">카메라 시작</button></div>
    <div class="mc-alert" role="alert" hidden></div>
    <div class="mc-modal" hidden><section class="mc-inventory" role="dialog" aria-modal="true" aria-labelledby="mc-inventory-title"><header><h2 id="mc-inventory-title">인벤토리</h2><button class="mc-close" type="button" aria-label="인벤토리 닫기">×</button></header><div class="mc-storage" aria-label="수집 보관함"></div><div class="mc-bag-slots">${slots('bag')}</div><div class="mc-item-preview" hidden><img alt=""><div><strong></strong><button class="mc-delete-item" type="button">아이템 삭제</button></div></div><p class="mc-inventory-help">1번: 다이아몬드 검 · 2–9번: 수집 아이템<br>수집 사진은 이 브라우저에만 저장됩니다.</p></section></div>`
  const $=<T extends Element>(selector:string)=>root.querySelector<T>(selector)!
  const stage=$<HTMLElement>('.mc-stage'),video=$<HTMLVideoElement>('.mc-video'),state=$<HTMLElement>('.mc-state'),cameraButton=$<HTMLButtonElement>('.mc-camera'),flipButton=$<HTMLButtonElement>('.mc-flip'),startButton=$<HTMLButtonElement>('.mc-start'),inventoryButton=$<HTMLButtonElement>('.mc-inventory-button'),closeButton=$<HTMLButtonElement>('.mc-close'),modal=$<HTMLElement>('.mc-modal'),entry=$<HTMLElement>('.mc-entry'),alert=$<HTMLElement>('.mc-alert'),notice=$<HTMLElement>('.mc-notice'),preview=$<HTMLElement>('.mc-item-preview')
  const game=new MinecraftGame();let renderer:MinecraftRenderer|undefined,hud:MinecraftHud|undefined,active=false,raf=0,cameraState='idle',preparing:Promise<void>|undefined,noticeTimer=0,previewId=''
  try{game.items=loadCollection(localStorage)}catch{/* Private browsing may deny storage access. */}
  function showError(text:string){alert.textContent=text;alert.hidden=false}
  function notify(text:string){clearTimeout(noticeTimer);notice.textContent=text;notice.hidden=false;noticeTimer=window.setTimeout(()=>{notice.hidden=true},3000)}
  function persist(){try{localStorage.setItem(COLLECTION_KEY,JSON.stringify(game.items))}catch{showError('이 브라우저의 저장 공간이 부족하거나 차단되어 있습니다. 수집 아이템은 현재 화면에서 유지되지만 새로고침하면 사라집니다.')}}
  function showItem(index:number){
    const item=game.items[index];preview.hidden=!item;previewId=item?.id??''
    if(item){$<HTMLImageElement>('.mc-item-preview img').src=item.image;$<HTMLImageElement>('.mc-item-preview img').alt=item.name;$<HTMLElement>('.mc-item-preview strong').textContent=item.name}
  }
  function renderItems(){
    $<HTMLElement>('#mc-inventory-title').textContent=`인벤토리 · ${game.items.length}/${COLLECTION_LIMIT}`
    for(const button of root.querySelectorAll<HTMLButtonElement>('[data-slot]')){
      const slot=Number(button.dataset.slot);if(!slot)continue
      const item=game.items[slot-1];button.replaceChildren();button.classList.toggle('mc-loot',Boolean(item))
      const name=item?.name??'비어 있음';button.title=`${slot+1} · ${name}`;button.setAttribute('aria-label',`${slot+1}번 슬롯 ${name}`)
      if(item){const image=new Image();image.src=item.image;image.alt='';button.append(image)}
    }
    const storage=$<HTMLElement>('.mc-storage');storage.replaceChildren()
    for(let index=8;index<COLLECTION_LIMIT;index++){
      const item=game.items[index],cell=document.createElement(item?'button':'span');cell.className='mc-storage-cell'
      if(item){const image=new Image();image.src=item.image;image.alt=item.name;cell.append(image);cell.title=item.name;cell.setAttribute('aria-label',item.name+' 자세히 보기');(cell as HTMLButtonElement).type='button';cell.addEventListener('click',()=>showItem(index))}
      storage.append(cell)
    }
    if(previewId){const index=game.items.findIndex(item=>item.id===previewId);showItem(index)}
    hud?.draw(game)
  }
  function inventory(open:boolean){game.inventory=open;modal.hidden=!open;inventoryButton.setAttribute('aria-expanded',String(open));if(open){renderItems();closeButton.focus()}else if(active)stage.focus({preventScroll:true})}
  const camera=createMinecraftCamera(video,game,{enabled:()=>active,state:(value,text)=>{cameraState=value;root.dataset.state=value;state.textContent=text;entry.hidden=value==='tracking'||value==='live';startButton.disabled=value==='loading';flipButton.disabled=value!=='live';startButton.textContent=value==='loading'?'준비 중…':'카메라 시작';cameraButton.textContent=value==='loading'?'시작 취소':value==='live'||value==='tracking'?'카메라 끄기':'카메라 켜기';alert.hidden=true;modal.hidden=!game.inventory;inventoryButton.setAttribute('aria-expanded',String(game.inventory))},error:showError,facing:value=>{root.dataset.facing=value;flipButton.textContent=value==='user'?'후면 카메라':'전면 카메라';flipButton.setAttribute('aria-label',flipButton.textContent+'로 전환')}})
  async function prepare(){
    if(renderer)return
    if(preparing)return preparing
    preparing=(async()=>{
      const [module,assets]=await Promise.all([import('./minecraft/renderer.ts'),loadMinecraftAssets()]);if(!active)return
      renderer=new module.MinecraftRenderer(stage,video,assets);hud=new MinecraftHud($<HTMLCanvasElement>('.mc-hud-canvas'),assets);hud.crosshair($<HTMLCanvasElement>('.mc-crosshair'))
      const image=document.createElement('img');image.src=assets.sword.src;image.alt='다이아몬드 검';$<HTMLElement>('.mc-sword-item').replaceChildren(image);renderItems();root.dataset.assets='true'
    })().finally(()=>{preparing=undefined})
    return preparing
  }
  async function start(){try{await prepare();if(active)await camera.start()}catch{showError('검 그래픽을 불러오지 못했습니다. WebGL을 지원하는 최신 브라우저에서 다시 열어 주세요.')}}
  function resize(){if(!active||!root.clientHeight)return;game.mask.aspect=root.clientWidth/root.clientHeight;renderer?.resize(root.clientWidth,root.clientHeight)}
  function frame(time:number){
    raf=0;if(!active||document.hidden)return
    camera.frame(time);renderer?.render(game,time);hud?.draw(game)
    root.dataset.armed=String(game.armed);root.dataset.selected=String(game.selected);root.dataset.target=String(game.targeting(time));root.dataset.swings=String(game.swings);root.dataset.hits=String(game.hits);root.dataset.hurt=String(game.hurtAmount(time));root.dataset.swinging=String(game.swinging(time));root.dataset.inventory=String(game.inventory);root.dataset.collected=String(game.items.length);root.dataset.targetHits=String(game.aimedHits(time));root.dataset.objectsReady=String(game.objectsReady)
    for(const button of root.querySelectorAll<HTMLButtonElement>('[data-slot]'))button.setAttribute('aria-pressed',String(Number(button.dataset.slot)===game.selected))
    if(cameraState==='live'){
      const target=game.target(time),item=game.items[game.selected-1]
      state.textContent=!game.armed?(item?`${item.name} · 1번을 눌러 검 선택`:'1번 슬롯의 검을 선택하세요.'):game.targeting(time)?`${target?.kind==='object'?'사물':'인물'} · ${game.aimedHits(time)}/${HITS_TO_COLLECT} 명중`:`인물·사물을 중앙 십자가에 맞추세요.${game.objectsReady?'':' · 사물 인식 준비 중'}`
    }
    raf=requestAnimationFrame(frame)
  }
  function attack(){
    if(cameraState!=='live'&&cameraState!=='tracking')return
    const time=performance.now();camera.refreshTarget(time);game.attack(time)
    const target=game.pendingCapture;if(!target)return;game.pendingCapture=undefined
    if(game.items.length>=COLLECTION_LIMIT){notify('인벤토리가 가득 찼습니다. 아이템을 삭제해 공간을 만들어 주세요.');return}
    try{
      const name=`${target.kind==='person'?'인물':'사물'} ${game.items.filter(item=>item.kind===target.kind).length+1}`
      const item={id:crypto.randomUUID(),name,kind:target.kind,image:thumbnail(target,game.mask.mirror),created:Date.now()}
      if(game.addItem(item)){persist();renderItems();notify(`${name} 수집! · 인벤토리에 저장했습니다.`)}
    }catch{showError('대상을 저장하지 못했습니다. 다시 조준해 주세요.')}
  }
  stage.addEventListener('pointerdown',event=>{if(!event.isPrimary||event.button!==0)return;event.preventDefault();stage.focus({preventScroll:true});attack()})
  stage.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();if(!event.repeat)attack()}})
  stage.addEventListener('contextmenu',event=>event.preventDefault())
  stage.addEventListener('wheel',event=>{if(!active||game.inventory)return;event.preventDefault();game.select((game.selected+(event.deltaY>0?1:8))%9)},{passive:false})
  for(const button of root.querySelectorAll<HTMLButtonElement>('[data-slot]'))button.addEventListener('click',()=>{const slot=Number(button.dataset.slot);game.select(slot);hud?.draw(game);if(game.inventory&&slot>0)showItem(slot-1);else preview.hidden=true})
  inventoryButton.addEventListener('click',()=>inventory(!game.inventory));closeButton.addEventListener('click',()=>inventory(false));modal.addEventListener('pointerdown',event=>{if(event.target===modal)inventory(false)})
  $<HTMLButtonElement>('.mc-delete-item').addEventListener('click',()=>{game.removeItem(previewId);previewId='';preview.hidden=true;persist();renderItems();closeButton.focus()})
  cameraButton.addEventListener('click',()=>{if(camera.running)camera.stop();else void start()});startButton.addEventListener('click',()=>void start());flipButton.addEventListener('click',()=>void camera.flip())
  addEventListener('keydown',event=>{
    if(!active)return
    if(event.code==='KeyE'&&!event.repeat){event.preventDefault();inventory(!game.inventory)}
    else if(event.key==='Escape'&&game.inventory){event.preventDefault();inventory(false)}
    else if(/^[1-9]$/.test(event.key)){event.preventDefault();game.select(Number(event.key)-1);hud?.draw(game)}
    else if(event.key==='Tab'&&game.inventory){const buttons=[...modal.querySelectorAll<HTMLButtonElement>('button')].filter(button=>!button.closest('[hidden]')),first=buttons[0]!,last=buttons.at(-1)!;if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}}
  })
  addEventListener('resize',resize)
  function activate(){if(active)return;active=true;resize();raf=requestAnimationFrame(frame);void start()}
  function deactivate(){active=false;cancelAnimationFrame(raf);raf=0;clearTimeout(noticeTimer);notice.hidden=true;camera.stop();renderer?.dispose();renderer=undefined;hud=undefined;modal.hidden=true}
  document.addEventListener('visibilitychange',()=>{if(document.hidden){camera.stop();cancelAnimationFrame(raf);raf=0}else if(active)raf=requestAnimationFrame(frame)})
  addEventListener('pagehide',()=>{camera.stop();renderer?.dispose();renderer=undefined})
  renderItems()
  return{activate,deactivate}
}
