type AudioOutput={stream:MediaStream;release:()=>void}
type State='idle'|'recording'|'saving'
type Session={recorder:MediaRecorder;canvas:HTMLCanvasElement;ctx:CanvasRenderingContext2D;video:MediaStream;audio:AudioOutput;chunks:Blob[];started:number;failed:boolean;seconds:number}

/** Records the rendered artwork and app audio, without requesting microphone access. */
export class ChristmasRecording {
  private session:Session|undefined
  private currentState:State='idle'
  private source:HTMLCanvasElement;private audio:()=>AudioOutput;private changed:(state:State,seconds:number)=>void;private error:(message:string)=>void
  constructor(source:HTMLCanvasElement,audio:()=>AudioOutput,changed:(state:State,seconds:number)=>void,error:(message:string)=>void){this.source=source;this.audio=audio;this.changed=changed;this.error=error}
  get supported(){return typeof MediaRecorder!=='undefined'&&typeof this.source.captureStream==='function'}
  get state(){return this.currentState}
  private setState(state:State,seconds=0){this.currentState=state;this.changed(state,seconds)}
  start(){
    if(this.session)return
    if(!this.supported){this.error('이 브라우저는 화면 녹화를 지원하지 않습니다. 최신 Chrome 또는 Safari에서 열어 주세요.');return}
    let video:MediaStream|undefined,audio:AudioOutput|undefined
    try{
      const canvas=document.createElement('canvas'),scale=Math.min(1,1920/Math.max(this.source.width,this.source.height))
      canvas.width=Math.max(2,Math.floor(this.source.width*scale/2)*2);canvas.height=Math.max(2,Math.floor(this.source.height*scale/2)*2)
      const ctx=canvas.getContext('2d')!;this.copyFrame(ctx,canvas)
      video=canvas.captureStream(30);audio=this.audio()
      const mixed=new MediaStream([...video.getVideoTracks(),...audio.stream.getAudioTracks()])
      const formats=['video/webm;codecs=vp8,opus','video/webm','video/mp4',''].filter(type=>!type||MediaRecorder.isTypeSupported(type))
      let recorder:MediaRecorder|undefined
      for(const mimeType of formats){try{recorder=new MediaRecorder(mixed,{...(mimeType?{mimeType}:{}),videoBitsPerSecond:5_000_000,audioBitsPerSecond:128_000});break}catch{/* Try the next available encoder. */}}
      if(!recorder)throw new Error('No recording encoder')
      const session:Session={recorder,canvas,ctx,video,audio,chunks:[],started:performance.now(),failed:false,seconds:0}
      recorder.ondataavailable=event=>{if(event.data.size)session.chunks.push(event.data)}
      recorder.onerror=()=>{session.failed=true;this.error('녹화를 마무리하지 못했습니다. 다시 녹화해 주세요.');if(recorder.state!=='inactive')this.stop()}
      recorder.onstop=()=>this.finish(session)
      this.session=session;recorder.start(500);this.setState('recording')
    }catch{
      video?.getTracks().forEach(track=>track.stop());audio?.release();this.session=undefined;this.setState('idle');this.error('녹화를 시작하지 못했습니다. 카메라를 켠 뒤 다시 시도해 주세요.')
    }
  }
  private copyFrame(ctx:CanvasRenderingContext2D,canvas:HTMLCanvasElement){
    // Keep the initial recording dimensions even if the phone rotates mid-clip.
    const scale=Math.min(canvas.width/this.source.width,canvas.height/this.source.height),width=this.source.width*scale,height=this.source.height*scale
    ctx.fillStyle='#efeee8';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(this.source,(canvas.width-width)/2,(canvas.height-height)/2,width,height)
  }
  frame(time:number){
    const session=this.session;if(!session||this.currentState!=='recording')return
    this.copyFrame(session.ctx,session.canvas)
    const seconds=Math.floor((time-session.started)/1000)
    if(seconds!==session.seconds){session.seconds=seconds;this.changed('recording',seconds)}
  }
  stop(){
    const session=this.session;if(!session||this.currentState!=='recording')return
    this.setState('saving',session.seconds)
    if(session.recorder.state!=='inactive')session.recorder.stop()
  }
  private finish(session:Session){
    if(this.session!==session)return
    try{
      if(!session.failed){
        const type=session.recorder.mimeType||session.chunks[0]?.type||'video/webm',blob=new Blob(session.chunks,{type})
        if(!blob.size)throw new Error('Empty recording')
        const url=URL.createObjectURL(blob),link=document.createElement('a'),extension=type.includes('mp4')?'mp4':'webm'
        link.href=url;link.download=`christmas-${new Date().toISOString().replace(/[:.]/g,'-')}.${extension}`;link.hidden=true
        document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60_000)
      }
    }catch{this.error('영상 저장에 실패했습니다. 다시 녹화해 주세요.')}
    finally{session.video.getTracks().forEach(track=>track.stop());session.audio.release();session.chunks=[];this.session=undefined;this.setState('idle')}
  }
}
