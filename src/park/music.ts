/** Original, quiet celesta waltz synthesized locally; no external audio files. */
export class ParkMusic {
  enabled=true
  private active=false
  private context?:AudioContext
  private master?:GainNode
  private timer:ReturnType<typeof setInterval>|undefined
  private next=0
  private step=0
  private voices=new Set<OscillatorNode>()
  constructor(){try{this.enabled=localStorage.getItem('park-music-muted')!=='true'}catch{/* Optional preference. */}}
  setActive(active:boolean){this.active=active;if(!active){this.pause();return}if(this.context&&this.enabled)void this.unlock()}
  async unlock(){
    if(!this.active||!this.enabled)return
    try{
      if(!this.context){this.context=new AudioContext();this.master=this.context.createGain();this.master.gain.value=0;this.master.connect(this.context.destination)}
      if(this.context.state==='suspended')await this.context.resume()
      if(!this.active||!this.enabled)return
      this.master!.gain.cancelScheduledValues(this.context.currentTime);this.master!.gain.setTargetAtTime(.09,this.context.currentTime,.25)
      if(!this.timer){this.next=this.context.currentTime+.05;this.schedule();this.timer=setInterval(()=>this.schedule(),100)}
    }catch{/* Browsers can wait for a user gesture to enable sound. */}
  }
  toggle(){this.enabled=!this.enabled;try{localStorage.setItem('park-music-muted',String(!this.enabled))}catch{/* Optional preference. */}if(this.enabled)void this.unlock();else this.pause();return this.enabled}
  private pause(){
    if(this.timer)clearInterval(this.timer);this.timer=undefined
    if(this.context&&this.master){const now=this.context.currentTime;this.master.gain.cancelScheduledValues(now);this.master.gain.setTargetAtTime(0,now,.07);for(const voice of this.voices){try{voice.stop(now+.3)}catch{/* Already ended. */}}}
  }
  private note(midi:number,time:number,duration:number,volume:number,type:OscillatorType='sine'){
    const ctx=this.context!,voice=ctx.createOscillator(),gain=ctx.createGain();voice.type=type;voice.frequency.value=440*Math.pow(2,(midi-69)/12)
    gain.gain.setValueAtTime(0,time);gain.gain.linearRampToValueAtTime(volume,time+.025);gain.gain.exponentialRampToValueAtTime(.0001,time+duration)
    voice.connect(gain);gain.connect(this.master!);voice.start(time);voice.stop(time+duration+.02);this.voices.add(voice)
    voice.onended=()=>{this.voices.delete(voice);voice.disconnect();gain.disconnect()}
  }
  private schedule(){
    if(!this.context||!this.active||!this.enabled)return
    const melody=[76,79,84,83,81,79,77,81,84,86,84,81,74,77,81,79,77,74,76,79,83,84,79,76,77,79,81,84,81,77,76,79,84,88,86,84,81,77,74,76,79,83,84,79,76,72,0,0]
    const chords=[[48,60,64,67],[53,60,65,69],[50,62,65,69],[55,59,62,67],[53,60,65,69],[48,60,64,67],[55,59,62,67],[48,60,64,67]]
    if(this.next<this.context.currentTime)this.next=this.context.currentTime+.05
    while(this.next<this.context.currentTime+.3){
      const index=this.step%melody.length,chord=chords[Math.floor(index/6)]!,note=melody[index]!
      if(note){this.note(note,this.next,.85,.26,'triangle');this.note(note+12,this.next,.55,.04)}
      if(index%6===0)this.note(chord[0]!,this.next,1.4,.2)
      if(index%6===2||index%6===4)for(const pitch of chord.slice(1))this.note(pitch,this.next,.55,.07)
      this.step++;this.next+=.3
    }
  }
}
