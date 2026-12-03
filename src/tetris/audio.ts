import type { GameEvent } from './model.ts'
export class RetroAudio {
  enabled = true
  private context?: AudioContext
  private volume?: GainNode
  unlock() {
    if (!this.enabled) return
    try {
      if (!this.context) {
        this.context = new AudioContext(); this.volume = this.context.createGain(); this.volume.gain.value = .055; this.volume.connect(this.context.destination)
      }
      if (this.context.state === 'suspended') void this.context.resume().catch(() => {})
    } catch { /* The game still works on devices without Web Audio. */ }
  }
  toggle() { this.enabled = !this.enabled; if (this.volume) this.volume.gain.value = this.enabled ? .055 : 0; if (this.enabled) this.unlock() }
  play(event: GameEvent | 'button') {
    if (!this.enabled || !this.context || !this.volume) return
    const sounds: Record<GameEvent | 'button', number[]> = { button: [440], move: [160], rotate: [420,630], drop: [280,140], lock: [110], line: [520,660,780,1040], start: [330,440,660], pause: [330,220], over: [440,330,220,110] }
    const frequencies = sounds[event], duration = event === 'move' || event === 'button' ? .022 : .065
    frequencies.forEach((frequency, i) => {
      const time = this.context!.currentTime + i * duration
      const oscillator = this.context!.createOscillator(), gain = this.context!.createGain()
      oscillator.type = 'square'; oscillator.frequency.setValueAtTime(frequency, time)
      gain.gain.setValueAtTime(0, time); gain.gain.linearRampToValueAtTime(event === 'move' ? .22 : .55, time + .003); gain.gain.exponentialRampToValueAtTime(.001, time + duration)
      oscillator.connect(gain); gain.connect(this.volume!); oscillator.start(time); oscillator.stop(time + duration + .01)
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect() }
    })
  }
}
