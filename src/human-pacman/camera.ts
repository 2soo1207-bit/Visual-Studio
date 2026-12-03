import { MouthTracker,FACE_FRESH_MS } from './tracking.ts'
import type { MouthPose } from './tracking.ts'

export function createPacmanCamera(video:HTMLVideoElement,callbacks:{enabled:()=>boolean;aspect:()=>number;state:(state:string)=>void;mouth:(pose:MouthPose|undefined,time:number)=>void;error:(message:string)=>void}){
  const tracker=new MouthTracker()
  let stream:MediaStream|undefined,worker:Worker|undefined,generation=0,loading=false,ready=false,busy=false,captured=0,lastVideo=-1,lastResult=0,timer=0
  function stop(){generation++;clearTimeout(timer);loading=false;ready=false;busy=false;lastResult=0;lastVideo=-1;worker?.terminate();worker=undefined;stream?.getTracks().forEach(track=>track.stop());stream=undefined;video.pause();video.srcObject=null;tracker.reset();callbacks.mouth(undefined,performance.now());callbacks.state('idle')}
  function fail(message:string){stop();callbacks.state('error');callbacks.error(message)}
  async function start(){
    if(!callbacks.enabled()||loading||stream)return
    stop();loading=true;const current=++generation;callbacks.state('loading')
    try{
      if(!isSecureContext||!navigator.mediaDevices?.getUserMedia)throw new Error('카메라는 신뢰할 수 있는 HTTPS 또는 localhost에서 사용할 수 있습니다.')
      const media=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'user'},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30,max:30}}})
      if(current!==generation||!callbacks.enabled()){media.getTracks().forEach(track=>track.stop());return}
      stream=media;video.srcObject=media;await video.play();if(current!==generation)return
      callbacks.state('tracking')
      media.getVideoTracks()[0]?.addEventListener('ended',()=>{if(current===generation)fail('카메라 연결이 종료되었습니다. 다시 연결해 주세요.')},{once:true})
      const receiver=new Worker(new URL('../christmas/vision-worker.ts',import.meta.url),{type:'module'});worker=receiver
      receiver.onmessage=event=>{
        if(current!==generation)return
        const data=event.data,time=performance.now()
        if(data.type==='ready'){ready=true;loading=false;clearTimeout(timer);callbacks.state('live')}
        else if(data.type==='result'){
          busy=false;lastResult=time
          const sampleTime=typeof data.time==='number'?data.time:time
          if(time-sampleTime>FACE_FRESH_MS){tracker.reset();callbacks.mouth(undefined,time);return}
          callbacks.mouth(tracker.update(data.face??[],video.videoWidth/video.videoHeight,callbacks.aspect(),sampleTime),time)
        }else if(data.type==='error')fail('얼굴 추적을 시작하지 못했습니다. 카메라를 다시 연결해 주세요.')
      }
      receiver.onerror=event=>{event.preventDefault();if(current===generation)fail('얼굴 추적 모듈을 실행하지 못했습니다. 최신 브라우저에서 다시 시도해 주세요.')}
      receiver.postMessage({type:'init',role:'face',base:new URL(import.meta.env.BASE_URL,location.href).href})
      timer=window.setTimeout(()=>{if(current===generation&&!ready)fail('얼굴 인식 준비가 지연되고 있습니다. 카메라를 다시 연결해 주세요.')},90000)
    }catch(reason){
      if(current!==generation)return
      const name=reason instanceof DOMException?reason.name:''
      fail(name==='NotAllowedError'||name==='SecurityError'?'카메라 권한을 허용해 주세요. 주소창의 사이트 권한과 시스템 카메라 권한을 확인한 뒤 다시 연결해 주세요.':name==='NotFoundError'?'연결된 카메라를 찾지 못했습니다.':name==='NotReadableError'?'다른 앱이 카메라를 사용 중인지 확인해 주세요.':reason instanceof Error?reason.message:'카메라를 시작하지 못했습니다.')
    }
  }
  function frame(time:number){
    if(ready&&worker&&!busy&&video.readyState>=2&&video.currentTime!==lastVideo&&time-captured>=40){
      busy=true;lastVideo=video.currentTime;captured=time;const current=generation,width=Math.min(640,video.videoWidth),height=Math.round(width*video.videoHeight/video.videoWidth)
      void createImageBitmap(video,{resizeWidth:width,resizeHeight:height}).then(bitmap=>{if(current!==generation||!worker){bitmap.close();return}worker.postMessage({type:'frame',bitmap,time},[bitmap])}).catch(()=>{if(current===generation)fail('카메라 영상을 읽지 못했습니다. 다시 연결해 주세요.')})
    }
    if(lastResult&&time-lastResult>FACE_FRESH_MS){tracker.reset();callbacks.mouth(undefined,time);lastResult=0}
    if(busy&&time-captured>10000)fail('얼굴 추적이 멈췄습니다. 카메라를 다시 연결해 주세요.')
  }
  function resize(){tracker.reset();callbacks.mouth(undefined,performance.now())}
  return{start,stop,frame,resize,get running(){return Boolean(stream)||loading}}
}
