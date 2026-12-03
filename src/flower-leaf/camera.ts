import { CottonHandTracker } from '../cotton-candy/hands.ts'
import type { Hand } from './simulation.ts'
import type { TrackedHand } from '../watertouch/tracking.ts'

/** A separate camera/worker lifecycle; existing camera examples keep their own sessions. */
export function createBotanicalCamera(video:HTMLVideoElement,options:{enabled:()=>boolean;aspect:()=>number;hands:(hands:Hand[],now:number)=>void;state:(state:string)=>void;error:(message:string)=>void}){
  const tracker=new CottonHandTracker()
  let stream:MediaStream|undefined,worker:Worker|undefined,generation=0,busy=false,ready=false,inFlight=false,timer=0,lastVideo=-1,lastCapture=0,lastResult=0
  let mirror=true,facing:'user'|'environment'='user'
  function stop(){
    generation++;busy=false;ready=false;inFlight=false;clearTimeout(timer);worker?.terminate();worker=undefined
    stream?.getTracks().forEach(t=>t.stop());stream=undefined;video.pause();video.srcObject=null;tracker.reset();lastVideo=-1;lastCapture=0;lastResult=0;options.hands([],performance.now());options.state('idle')
  }
  function trackingError(){
    clearTimeout(timer);worker?.terminate();worker=undefined;ready=false;inFlight=false;tracker.reset();options.hands([],performance.now());options.state('error');options.error('손 추적을 시작하지 못했습니다. 카메라를 다시 시작해 주세요.')
  }
  async function start(){
    if(!options.enabled()||busy)return
    stop();const current=++generation;busy=true;options.state('loading')
    try{
      if(!isSecureContext||!navigator.mediaDevices?.getUserMedia)throw new Error('카메라는 localhost 또는 HTTPS에서 사용할 수 있습니다. 이 컴퓨터에서는 localhost 주소로 접속해 주세요.')
      const media=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:facing},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30,max:30}}})
      if(current!==generation||!options.enabled()){media.getTracks().forEach(t=>t.stop());return}
      stream=media;video.srcObject=media;await video.play();if(current!==generation||!options.enabled())return
      video.style.transform=mirror?'scaleX(-1)':'none';busy=false;options.state('tracking')
      media.getVideoTracks()[0]?.addEventListener('ended',()=>{if(current!==generation)return;stop();options.error('카메라 연결이 종료되었습니다. 다시 시작해 주세요.')},{once:true})
      const receiver=new Worker(new URL('../watertouch/hand-worker.ts',import.meta.url),{type:'module'});worker=receiver
      receiver.onmessage=(event:MessageEvent)=>{
        if(current!==generation)return
        if(event.data.type==='ready'){clearTimeout(timer);ready=true;options.state('live')}
        else if(event.data.type==='result'){
          inFlight=false;lastResult=performance.now();const hands=event.data.hands as TrackedHand[]
          options.hands(tracker.update(hands,video.videoWidth/video.videoHeight,options.aspect(),mirror,lastResult),lastResult)
        }else if(event.data.type==='error'){console.warn('Flower & Leaf MediaPipe:',event.data.message);trackingError()}
      }
      receiver.onerror=event=>{event.preventDefault();if(current===generation)trackingError()}
      receiver.postMessage({type:'init',base:new URL(import.meta.env.BASE_URL,location.href).href})
      timer=window.setTimeout(()=>{if(current===generation&&!ready)trackingError()},35000)
    }catch(reason){
      if(current!==generation)return
      stop();options.state('error');const name=reason instanceof DOMException?reason.name:''
      options.error(name==='NotAllowedError'||name==='SecurityError'?'카메라 권한을 허용해 주세요. 주소창의 카메라 권한을 확인한 뒤 다시 시작할 수 있습니다.':name==='NotFoundError'?'연결된 카메라를 찾지 못했습니다.':name==='NotReadableError'?'다른 앱에서 카메라를 사용 중인지 확인해 주세요.':reason instanceof Error?reason.message:'카메라를 다시 시작해 주세요.')
    }
  }
  function frame(time:number){
    if(ready&&!inFlight&&worker&&video.readyState>=2&&video.currentTime!==lastVideo&&time-lastCapture>45){
      inFlight=true;lastVideo=video.currentTime;lastCapture=time;const current=generation,receiver=worker,width=Math.min(640,video.videoWidth),height=Math.round(width*video.videoHeight/video.videoWidth)
      void createImageBitmap(video,{resizeWidth:width,resizeHeight:height}).then(bitmap=>{if(current!==generation||worker!==receiver||!ready){bitmap.close();return}receiver.postMessage({type:'frame',bitmap,time},[bitmap])}).catch(reason=>{if(current===generation){console.warn(reason);trackingError()}})
    }
    if(lastResult&&time-lastResult>750){tracker.reset();options.hands([],time);lastResult=0}
  }
  return {start,stop,frame,get running(){return Boolean(stream)||busy},get mirrored(){return mirror},flip(){facing=facing==='user'?'environment':'user';mirror=facing==='user';void start()},toggleMirror(){mirror=!mirror;video.style.transform=mirror?'scaleX(-1)':'none';tracker.reset();options.hands([],performance.now())},reset(){tracker.reset()}}
}
