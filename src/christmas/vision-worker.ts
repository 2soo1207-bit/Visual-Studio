import { FilesetResolver,HandLandmarker,FaceLandmarker,ImageSegmenter } from '@mediapipe/tasks-vision'
let hands:HandLandmarker|undefined,face:FaceLandmarker|undefined,segmenter:ImageSegmenter|undefined
let role='hands'
self.onmessage=async(event:MessageEvent)=>{
  const msg=event.data
  if(msg.type==='init'){
    role=msg.role
    try{
      const files=await FilesetResolver.forVisionTasks(msg.base+'mediapipe',true)
      const wasm=await import(/* @vite-ignore */ files.wasmLoaderPath)
      const global=self as unknown as {ModuleFactory?:unknown}
      const initialize=async(delegate:'GPU'|'CPU')=>{
        global.ModuleFactory=wasm.default
        const options={runningMode:'VIDEO' as const,canvas:new OffscreenCanvas(1,1)}
        if(role==='hands')hands=await HandLandmarker.createFromOptions(files,{...options,numHands:2,minHandDetectionConfidence:.45,minHandPresenceConfidence:.45,minTrackingConfidence:.4,baseOptions:{modelAssetPath:msg.base+'mediapipe/hand_landmarker.task',delegate}})
        else if(role==='face')face=await FaceLandmarker.createFromOptions(files,{...options,numFaces:1,minFaceDetectionConfidence:.45,minFacePresenceConfidence:.45,minTrackingConfidence:.45,baseOptions:{modelAssetPath:msg.base+'mediapipe/face_landmarker.task',delegate}})
        else segmenter=await ImageSegmenter.createFromOptions(files,{...options,outputConfidenceMasks:true,outputCategoryMask:false,baseOptions:{modelAssetPath:msg.base+'mediapipe/selfie_segmenter.tflite',delegate}})
      }
      const probe=new OffscreenCanvas(1,1).getContext('webgl2')
      const debug=probe?.getExtension('WEBGL_debug_renderer_info')
      const renderer=probe&&debug?String(probe.getParameter(debug.UNMASKED_RENDERER_WEBGL)):''
      const software=!probe||/swiftshader|llvmpipe|software/i.test(renderer)
      probe?.getExtension('WEBGL_lose_context')?.loseContext()
      if(software)await initialize('CPU')
      else try{await initialize('GPU')}catch{await initialize('CPU')}
      self.postMessage({type:'ready',role})
    }catch(error){self.postMessage({type:'error',message:String(error)})}
  }else if(msg.type==='frame'){
    const bitmap=msg.bitmap as ImageBitmap
    try{
      if(hands){
        const result=hands.detectForVideo(bitmap,msg.time)
        self.postMessage({type:'result',role,hands:result.landmarks.map((points,i)=>({label:result.handedness[i]?.[0]?.categoryName??String(i),points:points.map(p=>({x:p.x,y:p.y,z:p.z}))})),time:msg.time})
      }else if(face){
        const points=face.detectForVideo(bitmap,msg.time).faceLandmarks[0]?.map(p=>({x:p.x,y:p.y,z:p.z}))??[]
        self.postMessage({type:'result',role,face:points,time:msg.time})
      }else if(segmenter){
        segmenter.segmentForVideo(bitmap,msg.time,result=>{
          const person=result.confidenceMasks?.[0]
          const mask=person?{data:person.getAsFloat32Array().slice(),width:person.width,height:person.height}:undefined
          self.postMessage({type:'result',role,mask,time:msg.time},{transfer:mask?[mask.data.buffer as ArrayBuffer]:[]})
        })
      }
    }catch(error){self.postMessage({type:'error',message:String(error)})}
    finally{bitmap.close()}
  }
}
