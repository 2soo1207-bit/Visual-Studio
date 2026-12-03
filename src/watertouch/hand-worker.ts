import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'
import type { TrackedHand } from './tracking.ts'
let detector: HandLandmarker | undefined
self.onmessage=async(event:MessageEvent)=>{
  const message=event.data
  if(message.type==='init'){
    try{
      const files=await FilesetResolver.forVisionTasks(message.base+'mediapipe',true)
      const wasm=await import(/* @vite-ignore */ files.wasmLoaderPath)
      const globals=self as unknown as {ModuleFactory?:unknown}
      const options={runningMode:'VIDEO' as const,numHands:2,minHandDetectionConfidence:.5,minHandPresenceConfidence:.45,minTrackingConfidence:.45,canvas:new OffscreenCanvas(1,1)}
      // Keep the GPU available for water while landmark inference runs in this worker.
      globals.ModuleFactory=wasm.default
      try{detector=await HandLandmarker.createFromOptions(files,{...options,baseOptions:{modelAssetPath:message.base+'mediapipe/hand_landmarker.task',delegate:'CPU'}})}
      catch{globals.ModuleFactory=wasm.default;detector=await HandLandmarker.createFromOptions(files,{...options,canvas:new OffscreenCanvas(1,1),baseOptions:{modelAssetPath:message.base+'mediapipe/hand_landmarker.task',delegate:'GPU'}})}
      self.postMessage({type:'ready'})
    }catch(error){self.postMessage({type:'error',message:String(error)})}
  }else if(message.type==='frame'){
    const bitmap=message.bitmap as ImageBitmap
    try{
      if(!detector)throw new Error('손 추적 모델이 준비되지 않았습니다.')
      const result=detector.detectForVideo(bitmap,message.time)
      const hands:TrackedHand[]=result.landmarks.map((points,index)=>({label:result.handedness[index]?.[0]?.categoryName??String(index),points:points.map(p=>({x:p.x,y:p.y,z:p.z}))}))
      self.postMessage({type:'result',hands,time:message.time})
    }catch(error){self.postMessage({type:'error',message:String(error)})}
    finally{bitmap.close()}
  }
}
