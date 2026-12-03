import { FilesetResolver,InteractiveSegmenterLegacy } from '@mediapipe/tasks-vision'
let segmenter:InteractiveSegmenterLegacy|undefined
self.onmessage=async(event:MessageEvent)=>{
  const message=event.data
  if(message.type==='init'){
    try{
      const files=await FilesetResolver.forVisionTasks(message.base+'mediapipe',true)
      const wasm=await import(/* @vite-ignore */ files.wasmLoaderPath)
      ;(self as unknown as {ModuleFactory?:unknown}).ModuleFactory=wasm.default
      segmenter=await InteractiveSegmenterLegacy.createFromOptions(files,{canvas:new OffscreenCanvas(1,1),baseOptions:{modelAssetPath:message.base+'mediapipe/magic_touch.tflite',delegate:'CPU'},outputConfidenceMasks:true,outputCategoryMask:false})
      self.postMessage({type:'ready'})
    }catch(error){self.postMessage({type:'error',message:String(error)})}
  }else if(message.type==='frame'){
    const bitmap=message.bitmap as ImageBitmap
    try{
      segmenter?.segment(bitmap,{keypoint:{x:.5,y:.5}},result=>{
        // MagicTouch exports a single foreground-confidence channel (unlike
        // a multi-class category segmenter with a separate background channel).
        const foreground=result.confidenceMasks?.[0]
        if(!foreground){self.postMessage({type:'result'});return}
        const mask={data:foreground.getAsFloat32Array().slice(),width:foreground.width,height:foreground.height}
        const canvas=new OffscreenCanvas(mask.width,mask.height),ctx=canvas.getContext('2d')!
        ctx.drawImage(bitmap,0,0,mask.width,mask.height)
        const pixels=ctx.getImageData(0,0,mask.width,mask.height).data
        self.postMessage({type:'result',mask,pixels,time:message.time},{transfer:[mask.data.buffer,pixels.buffer]})
      })
    }catch(error){self.postMessage({type:'error',message:String(error)})}
    finally{bitmap.close()}
  }
}
