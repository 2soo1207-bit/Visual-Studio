export class PacmanAudio {
  muted=false;private context:AudioContext|undefined
  unlock(){if(this.muted)return;try{this.context??=new AudioContext();void this.context.resume().catch(()=>{})}catch{/* Sound is optional on restricted browsers. */}}
  play(kind:'bite'|'ghost'|'over',combo:number){
    const ctx=this.context;if(this.muted||!ctx||ctx.state!=='running')return
    const now=ctx.currentTime,oscillator=ctx.createOscillator(),gain=ctx.createGain();oscillator.type=kind==='ghost'?'sawtooth':'square'
    oscillator.frequency.setValueAtTime(kind==='bite'?480+Math.min(combo,12)*35:kind==='ghost'?180:420,now);oscillator.frequency.exponentialRampToValueAtTime(kind==='bite'?980:70,now+.11)
    gain.gain.setValueAtTime(.025,now);gain.gain.exponentialRampToValueAtTime(.0001,now+.15);oscillator.connect(gain);gain.connect(ctx.destination);oscillator.start(now);oscillator.stop(now+.16);oscillator.onended=()=>{oscillator.disconnect();gain.disconnect()}
  }
  dispose(){void this.context?.close().catch(()=>{});this.context=undefined}
}
