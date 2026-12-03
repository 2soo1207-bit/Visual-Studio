import { ChristmasTracker } from './tracking.ts'
import type { ChristmasMagic } from './model.ts'
import type { Landmark,TrackedHand } from '../watertouch/tracking.ts'

type Job={role:string;worker:Worker;ready:boolean;inFlight:boolean;lastVideo:number;lastCapture:number;interval:number;width:number}
/** Independent workers keep person segmentation and face inference from delaying fingertip gestures. */
export function createChristmasCamera(video:HTMLVideoElement,model:ChristmasMagic,options:{enabled:()=>boolean;state:(state:string,message?:string)=>void;error:(message:string)=>void}){
  const tracker=new ChristmasTracker(),jobs:Job[]=[]
  let stream:MediaStream|undefined,generation=0,loading=false,timer=0,lastHands=0,lastFace=0,rawHands:TrackedHand[]=[],rawFace:Landmark[]=[]
  function stop(){
    generation++;loading=false;clearTimeout(timer);for(const job of jobs)job.worker.terminate();jobs.length=0
    stream?.getTracks().forEach(t=>t.stop());stream=undefined;video.pause();video.srcObject=null;tracker.reset();model.clearInput();model.snow.mask.clear();model.snow.target=0;rawHands=[];rawFace=[];lastHands=0;lastFace=0;options.state('idle')
  }
  function fail(message:string){stop();options.state('error');options.error(message)}
  function publish(now:number){
    const videoAspect=video.videoWidth/video.videoHeight
    const result=tracker.update(now-lastHands<900?rawHands:[],now-lastFace<1300?rawFace:[],videoAspect,model.aspect,true,now)
    model.input(result.hands,result.face,now)
  }
  async function start(){
    if(!options.enabled()||loading)return
    stop();const current=++generation;loading=true;options.state('loading','카메라 연결 중')
    try{
      if(!isSecureContext||!navigator.mediaDevices?.getUserMedia)throw new Error('카메라는 신뢰할 수 있는 HTTPS 또는 localhost에서 사용할 수 있습니다. 인증서 경고와 사이트 권한을 확인해 주세요.')
      const media=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30,max:30}}})
      if(current!==generation||!options.enabled()){media.getTracks().forEach(t=>t.stop());return}
      stream=media;video.srcObject=media;await video.play();if(current!==generation||!options.enabled())return
      options.state('tracking','크리스마스 마법 준비 중');media.getVideoTracks()[0]?.addEventListener('ended',()=>{if(current===generation)fail('카메라 연결이 종료되었습니다. 다시 켜 주세요.')},{once:true})
      const roles=['hands','face','person']
      for(const role of roles){
        const receiver=new Worker(new URL('./vision-worker.ts',import.meta.url),{type:'module'})
        const job:Job={role,worker:receiver,ready:false,inFlight:false,lastVideo:-1,lastCapture:0,interval:role==='hands'?48:role==='face'?90:135,width:role==='person'?256:480};jobs.push(job)
        receiver.onmessage=event=>{
          if(current!==generation)return
          const data=event.data,now=performance.now()
          if(data.type==='ready'){
            job.ready=true;const count=jobs.filter(j=>j.ready).length
            if(count===roles.length){clearTimeout(timer);loading=false;options.state('live')}
            else options.state('tracking',`손·얼굴·눈 준비 중 ${count} / ${roles.length}`)
          }else if(data.type==='result'){
            job.inFlight=false
            if(role==='hands'){lastHands=now;rawHands=data.hands;publish(now)}
            else if(role==='face'){lastFace=now;rawFace=data.face;publish(now)}
            else if(data.mask){const mask=model.snow.mask;mask.videoAspect=video.videoWidth/video.videoHeight;mask.mirror=true;mask.set(data.mask.data,data.mask.width,data.mask.height,now)}
          }else if(data.type==='error'){console.warn('Christmas MediaPipe:',role,data.message);fail('손·얼굴 인식을 시작하지 못했습니다. 카메라를 다시 켜 주세요.')}
        }
        receiver.onerror=event=>{event.preventDefault();if(current===generation)fail('추적 모듈을 불러오지 못했습니다. 새로고침 후 다시 켜 주세요.')}
        receiver.postMessage({type:'init',role,base:new URL(import.meta.env.BASE_URL,location.href).href})
      }
      timer=window.setTimeout(()=>{if(current===generation&&loading)fail('인식 모델 준비가 지연되고 있습니다. 카메라를 다시 켜 주세요.')},120000)
    }catch(reason){
      if(current!==generation)return
      const name=reason instanceof DOMException?reason.name:''
      fail(name==='NotAllowedError'||name==='SecurityError'?'카메라 권한이 꺼져 있습니다. 주소창의 사이트 권한과 시스템 카메라 권한을 허용한 뒤 다시 켜 주세요.':name==='NotFoundError'?'연결된 카메라를 찾지 못했습니다.':name==='NotReadableError'?'다른 앱이 카메라를 사용 중인지 확인해 주세요.':reason instanceof Error?reason.message:'카메라를 켜지 못했습니다. 다시 시도해 주세요.')
    }
  }
  function frame(time:number){
    if(video.readyState<2)return
    for(const job of jobs){
      if(job.ready&&!job.inFlight&&video.currentTime!==job.lastVideo&&time-job.lastCapture>job.interval){
        job.inFlight=true;job.lastVideo=video.currentTime;job.lastCapture=time;const current=generation,width=Math.min(job.width,video.videoWidth),height=Math.round(width*video.videoHeight/video.videoWidth)
        void createImageBitmap(video,{resizeWidth:width,resizeHeight:height}).then(bitmap=>{if(current!==generation){bitmap.close();return}job.worker.postMessage({type:'frame',bitmap,time},[bitmap])}).catch(()=>{if(current===generation)fail('카메라 프레임을 읽지 못했습니다. 다시 켜 주세요.')})
      }
      if(job.inFlight&&time-job.lastCapture>12000){fail('카메라 인식이 멈췄습니다. 다시 켜 주세요.');return}
    }
    if(lastHands&&time-lastHands>950){rawHands=[];lastHands=0;publish(time)}
    if(lastFace&&time-lastFace>1400){rawFace=[];lastFace=0;publish(time)}
  }
  return{start,stop,frame,get running(){return Boolean(stream)||loading}}
}
