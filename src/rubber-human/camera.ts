import { RubberHands } from './tracking.ts'
import type { RubberHuman } from './model.ts'
import type { Landmark,TrackedHand } from '../watertouch/tracking.ts'

type Job={worker:Worker;role:string;ready:boolean;busy:boolean;captured:number;videoTime:number;interval:number}
export function createRubberCamera(video:HTMLVideoElement,model:RubberHuman,callbacks:{enabled:()=>boolean;aspect:()=>number;state:(state:string,text:string)=>void;error:(text:string)=>void}){
  const hands=new RubberHands(),jobs:Job[]=[]
  let stream:MediaStream|undefined,generation=0,loading=false,timer=0,facePoints:Landmark[]=[],lastFace=0,lastHands=0
  function stop(){
    generation++;loading=false;clearTimeout(timer);jobs.forEach(job=>job.worker.terminate());jobs.length=0
    stream?.getTracks().forEach(track=>track.stop());stream=undefined;video.pause();video.srcObject=null;hands.reset();model.reset();model.loseFace();facePoints=[];lastFace=0;lastHands=0
    callbacks.state('idle','카메라 대기 중')
  }
  function fail(text:string){stop();callbacks.state('error','카메라를 확인해 주세요');callbacks.error(text)}
  async function start(){
    if(!callbacks.enabled()||loading)return
    stop();loading=true;const current=++generation;callbacks.state('loading','카메라 연결 중')
    try{
      if(!isSecureContext||!navigator.mediaDevices?.getUserMedia)throw new Error('카메라는 신뢰할 수 있는 HTTPS 또는 localhost 주소에서 사용할 수 있습니다.')
      const media=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30,max:30}}})
      if(current!==generation||!callbacks.enabled()){media.getTracks().forEach(track=>track.stop());return}
      stream=media;video.srcObject=media;await video.play();if(current!==generation)return
      callbacks.state('tracking','손·얼굴 인식 준비 중')
      media.getVideoTracks()[0]?.addEventListener('ended',()=>{if(current===generation)fail('카메라 연결이 종료되었습니다. 다시 켜 주세요.')},{once:true})
      for(const role of ['hands','face']){
        // Reuse the local MediaPipe loader, leaving Christmas behavior unchanged.
        const worker=new Worker(new URL('../christmas/vision-worker.ts',import.meta.url),{type:'module'}),job:Job={worker,role,ready:false,busy:false,captured:0,videoTime:-1,interval:role==='hands'?40:65};jobs.push(job)
        worker.onmessage=event=>{
          if(current!==generation)return
          const data=event.data,now=performance.now()
          if(data.type==='ready'){job.ready=true;if(jobs.length===2&&jobs.every(job=>job.ready)){clearTimeout(timer);loading=false;callbacks.state('live','얼굴 위에서 엄지와 검지를 맞대세요')}}
          else if(data.type==='result'){
            job.busy=false
            if(role==='face'){facePoints=data.face??[];lastFace=now;model.face(facePoints,video.videoWidth/video.videoHeight,callbacks.aspect(),now)}
            else{lastHands=now;model.input(hands.update(data.hands as TrackedHand[],video.videoWidth/video.videoHeight,callbacks.aspect(),now),now)}
          }else if(data.type==='error')fail('손·얼굴 인식 모델을 불러오지 못했습니다. 카메라를 다시 켜 주세요.')
        }
        worker.onerror=event=>{event.preventDefault();if(current===generation)fail('추적 모듈을 실행하지 못했습니다. 최신 Chrome 또는 Safari에서 다시 시도해 주세요.')}
        worker.postMessage({type:'init',role,base:new URL(import.meta.env.BASE_URL,location.href).href})
      }
      timer=window.setTimeout(()=>{if(current===generation&&loading)fail('인식 모델 준비가 지연되고 있습니다. 카메라를 다시 켜 주세요.')},90000)
    }catch(reason){
      if(current!==generation)return
      const name=reason instanceof DOMException?reason.name:''
      fail(name==='NotAllowedError'||name==='SecurityError'?'카메라 권한이 꺼져 있습니다. 주소창의 사이트 권한과 시스템 카메라 권한을 허용한 뒤 다시 켜 주세요.':name==='NotFoundError'?'연결된 카메라를 찾지 못했습니다.':name==='NotReadableError'?'다른 앱이 카메라를 사용 중인지 확인해 주세요.':reason instanceof Error?reason.message:'카메라를 시작하지 못했습니다.')
    }
  }
  function frame(time:number){
    if(video.readyState<2)return
    for(const job of jobs){
      if(job.ready&&!job.busy&&video.currentTime!==job.videoTime&&time-job.captured>job.interval){
        job.busy=true;job.videoTime=video.currentTime;job.captured=time;const current=generation,width=Math.min(480,video.videoWidth),height=Math.round(width*video.videoHeight/video.videoWidth)
        void createImageBitmap(video,{resizeWidth:width,resizeHeight:height}).then(bitmap=>{if(current!==generation){bitmap.close();return}job.worker.postMessage({type:'frame',bitmap,time},[bitmap])}).catch(()=>{if(current===generation)fail('카메라 프레임을 읽지 못했습니다. 다시 켜 주세요.')})
      }
      if(job.busy&&time-job.captured>10000){fail('손·얼굴 추적이 멈췄습니다. 카메라를 다시 켜 주세요.');return}
    }
    if(lastHands&&time-lastHands>650){model.input([],time);hands.reset();lastHands=0}
    if(lastFace&&time-lastFace>650){model.loseFace();facePoints=[];lastFace=0}
  }
  function resize(){model.reset();model.loseFace();hands.reset();if(facePoints.length)model.face(facePoints,video.videoWidth/video.videoHeight,callbacks.aspect(),performance.now())}
  return{start,stop,frame,resize,get running(){return Boolean(stream)||loading}}
}
