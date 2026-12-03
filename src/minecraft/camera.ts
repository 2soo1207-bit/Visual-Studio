import type { MinecraftGame } from './model.ts'
import { cutoutAtCenter,sameTarget } from './collection.ts'

export type CameraFacing='user'|'environment'
export function cameraConstraints(facing:CameraFacing):MediaStreamConstraints {
  return{audio:false,video:{facingMode:{ideal:facing},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30,max:30}}}
}
export function createMinecraftCamera(video:HTMLVideoElement,game:MinecraftGame,callbacks:{enabled:()=>boolean;state:(state:string,text:string)=>void;error:(text:string)=>void;facing?:(facing:CameraFacing)=>void}){
  let stream:MediaStream|undefined,worker:Worker|undefined,objects:Worker|undefined,generation=0,busy=false,ready=false,inFlight=false,lastVideo=-1,captured=0,timer=0,objectTimer=0,objectBusy=false,objectCaptured=0,facing:CameraFacing='user'
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true})!
  function stop(){generation++;busy=false;ready=false;inFlight=false;objectBusy=false;clearTimeout(timer);clearTimeout(objectTimer);worker?.terminate();objects?.terminate();worker=objects=undefined;stream?.getTracks().forEach(track=>track.stop());stream=undefined;video.pause();video.srcObject=null;game.clear();lastVideo=-1;callbacks.state('idle','카메라 대기 중')}
  function fail(text:string){stop();callbacks.state('error','카메라를 확인해 주세요');callbacks.error(text)}
  function objectFailure(){objects?.terminate();objects=undefined;objectBusy=false;game.object=undefined;game.objectsReady=false;clearTimeout(objectTimer);callbacks.error('사물 인식을 시작하지 못했습니다. 인물 수집은 사용할 수 있습니다. 카메라를 다시 켜서 재시도해 주세요.')}
  function startObjects(current:number,base:string){
    const receiver=new Worker(new URL('./object-worker.ts',import.meta.url),{type:'module'});objects=receiver
    receiver.onmessage=event=>{
      if(current!==generation)return
      const data=event.data
      if(data.type==='ready'){clearTimeout(objectTimer);game.objectsReady=true}
      else if(data.type==='result'){
        objectBusy=false
        if(data.mask&&data.pixels)game.object=cutoutAtCenter(data.mask.data,data.mask.width,data.mask.height,data.pixels,'object',data.time)
        else game.object=undefined
      }else if(data.type==='error')objectFailure()
    }
    receiver.onerror=event=>{event.preventDefault();if(current===generation)objectFailure()}
    receiver.postMessage({type:'init',base});objectTimer=window.setTimeout(()=>{if(current===generation&&!game.objectsReady)objectFailure()},90000)
  }
  async function start(requested:CameraFacing=facing){
    if(!callbacks.enabled()||busy)return
    stop();busy=true;const current=++generation;callbacks.state('loading','카메라 연결 중')
    try{
      if(!isSecureContext||!navigator.mediaDevices?.getUserMedia)throw new Error('카메라는 신뢰할 수 있는 HTTPS 또는 localhost에서 사용할 수 있습니다.')
      const media=await navigator.mediaDevices.getUserMedia(cameraConstraints(requested))
      if(current!==generation||!callbacks.enabled()){media.getTracks().forEach(track=>track.stop());return}
      stream=media
      const actual=media.getVideoTracks()[0]?.getSettings().facingMode
      facing=actual==='environment'?'environment':actual==='user'?'user':requested
      game.mask.mirror=facing==='user';callbacks.facing?.(facing)
      video.srcObject=media;await video.play();if(current!==generation)return
      callbacks.state('tracking','인물·사물 인식 준비 중')
      if(actual&&actual!==requested)callbacks.error('요청한 카메라가 없어 사용 가능한 카메라를 연결했습니다.')
      media.getVideoTracks()[0]?.addEventListener('ended',()=>{if(current===generation)fail('카메라 연결이 종료되었습니다. 다시 켜 주세요.')},{once:true})
      const receiver=new Worker(new URL('../christmas/vision-worker.ts',import.meta.url),{type:'module'});worker=receiver
      receiver.onmessage=event=>{
        if(current!==generation)return
        const data=event.data
        if(data.type==='ready'){clearTimeout(timer);ready=true;busy=false;callbacks.state('live','클릭·터치로 검 휘두르기')}
        else if(data.type==='result'){
          inFlight=false
          if(data.mask){
            const {width,height}=data.mask,time=performance.now()
            game.mask.videoAspect=video.videoWidth/video.videoHeight;game.mask.mirror=facing==='user';game.mask.set(data.mask.data,width,height,time)
            // Use unsmoothed connected foreground for capture, so a previous
            // person's silhouette cannot leak into the next inventory item.
            canvas.width=width;canvas.height=height;ctx.drawImage(video,0,0,width,height)
            game.person=cutoutAtCenter(data.mask.data,width,height,ctx.getImageData(0,0,width,height).data,'person',time)
            if(game.personTargeting(time))game.object=undefined
          }
        }else if(data.type==='error')fail('인물 인식을 시작하지 못했습니다. 카메라를 다시 켜 주세요.')
      }
      receiver.onerror=event=>{event.preventDefault();if(current===generation)fail('인물 추적 모듈을 실행하지 못했습니다. 최신 브라우저에서 다시 시도해 주세요.')}
      const base=new URL(import.meta.env.BASE_URL,location.href).href
      receiver.postMessage({type:'init',role:'person',base});startObjects(current,base)
      timer=window.setTimeout(()=>{if(current===generation&&!ready)fail('인물 인식 준비가 지연되고 있습니다. 카메라를 다시 켜 주세요.')},90000)
    }catch(reason){if(current!==generation)return;const name=reason instanceof DOMException?reason.name:'';fail(name==='NotAllowedError'||name==='SecurityError'?'카메라 권한을 허용해 주세요. 주소창의 사이트 권한과 시스템 카메라 권한을 확인한 뒤 다시 켜 주세요.':name==='NotFoundError'?'연결된 카메라를 찾지 못했습니다.':name==='NotReadableError'?'다른 앱이 카메라를 사용 중인지 확인해 주세요.':reason instanceof Error?reason.message:'카메라를 시작하지 못했습니다.')}
  }
  function frame(time:number){
    if(ready&&worker&&!inFlight&&video.readyState>=2&&video.currentTime!==lastVideo&&time-captured>100){
      inFlight=true;lastVideo=video.currentTime;captured=time;const current=generation,width=Math.min(256,video.videoWidth),height=Math.round(width*video.videoHeight/video.videoWidth)
      void createImageBitmap(video,{resizeWidth:width,resizeHeight:height}).then(bitmap=>{if(current!==generation){bitmap.close();return}worker?.postMessage({type:'frame',bitmap,time},[bitmap])}).catch(()=>{if(current===generation)fail('카메라 영상을 읽지 못했습니다. 다시 켜 주세요.')})
    }
    if(game.objectsReady&&objects&&!objectBusy&&!game.personTargeting(time)&&video.readyState>=2&&time-objectCaptured>650){
      objectBusy=true;objectCaptured=time;const current=generation,width=Math.min(384,video.videoWidth),height=Math.round(width*video.videoHeight/video.videoWidth)
      void createImageBitmap(video,{resizeWidth:width,resizeHeight:height}).then(bitmap=>{if(current!==generation||!objects){bitmap.close();return}objects.postMessage({type:'frame',bitmap,time},[bitmap])}).catch(()=>{if(current===generation)objectFailure()})
    }
    if(inFlight&&time-captured>10000)fail('인물 추적이 멈췄습니다. 카메라를 다시 켜 주세요.')
    if(objectBusy&&time-objectCaptured>15000)objectFailure()
  }
  function refreshTarget(time:number){
    const target=game.target(time);if(!target||video.readyState<2)return
    canvas.width=target.width;canvas.height=target.height;ctx.drawImage(video,0,0,canvas.width,canvas.height)
    const fresh=cutoutAtCenter(target.mask,target.width,target.height,ctx.getImageData(0,0,canvas.width,canvas.height).data,target.kind,target.time)
    const valid=fresh&&sameTarget(target,fresh)?fresh:undefined
    if(target.kind==='person')game.person=valid;else game.object=valid
  }
  return{start,stop,frame,refreshTarget,flip:()=>start(facing==='user'?'environment':'user'),get facing(){return facing},get running(){return Boolean(stream)||busy}}
}
