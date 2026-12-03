const BASE_URL = import.meta.env?.BASE_URL ?? '/'
const HO_URL = `${BASE_URL}sounds/santa-hohoho.mp3`
const MUSIC_URL = `${BASE_URL}sounds/BG.mp3`

export class ChristmasAudio {
  muted = false
  private context: AudioContext | undefined
  private master: GainNode | undefined
  private recordingOutputs = new Set<MediaStreamAudioDestinationNode>()
  private preloadTask: Promise<void> | undefined
  private hoBuffer: AudioBuffer | undefined
  private musicBuffer: AudioBuffer | undefined
  private hoSource: AudioBufferSourceNode | undefined
  private musicSource: AudioBufferSourceNode | undefined
  private musicGain: GainNode | undefined
  private sources = new Set<AudioScheduledSourceNode>()
  private enabled = false
  private complete = false
  private session = 0
  private hoRequest = 0

  private getContext() {
    if (!this.context) {
      this.context = new AudioContext()
      this.master = this.context.createGain()
      this.master.gain.value = 1
      this.master.connect(this.context.destination)
    }
    return this.context
  }

  /** Records only app sounds. No microphone or media-capture permission is used. */
  createRecordingOutput(): { stream: MediaStream; release: () => void } {
    const ctx = this.getContext(), destination = ctx.createMediaStreamDestination()
    // Keep the capture clock alive between effects and while muted. An entirely
    // inactive graph can omit silent audio samples in a MediaRecorder stream.
    const silence = ctx.createConstantSource()
    silence.offset.value = 0
    silence.connect(destination)
    silence.start()
    this.master!.connect(destination)
    this.recordingOutputs.add(destination)
    // A running context produces continuous silent samples even while muted.
    void ctx.resume().then(() => {
      if (!this.recordingOutputs.size && !this.enabled) this.suspendIfIdle()
      else this.syncMusic()
    }).catch(() => {})
    let released = false
    return {
      stream: destination.stream,
      release: () => {
        if (released) return
        released = true
        this.recordingOutputs.delete(destination)
        silence.stop()
        silence.disconnect()
        this.master!.disconnect(destination)
        for (const track of destination.stream.getTracks()) track.stop()
        this.suspendIfIdle()
      },
    }
  }

  private suspendIfIdle() {
    if (!this.recordingOutputs.size && !this.enabled) void this.context?.suspend().catch(() => {})
  }

  /** Decode early, without requesting playback or resuming the audio context. */
  preload(): Promise<void> {
    if (this.preloadTask) return this.preloadTask
    this.preloadTask = (async () => {
      const ctx = this.getContext()
      const decode = async (url: string) => {
        const response = await fetch(url)
        if (!response.ok) throw new Error(`Christmas audio unavailable: ${response.status}`)
        return ctx.decodeAudioData(await response.arrayBuffer())
      }
      const results = await Promise.allSettled([decode(HO_URL), decode(MUSIC_URL)])
      if (results[0].status === 'fulfilled') this.hoBuffer = results[0].value
      if (results[1].status === 'fulfilled') this.musicBuffer = results[1].value
      // A missing track must not silence the other track or synthesized effects.
      if (!this.hoBuffer || !this.musicBuffer) this.preloadTask = undefined
    })().catch(() => { this.preloadTask = undefined })
    return this.preloadTask
  }

  unlock() {
    if (this.muted) return
    try {
      this.enabled = true
      const ctx = this.getContext(), session = this.session
      void ctx.resume().then(() => {
        if (session === this.session) this.syncMusic()
      }).catch(() => {})
      void this.preload().then(() => {
        if (session === this.session) this.syncMusic()
      })
    } catch { /* The visual interaction also works on silent devices. */ }
  }

  setSantaComplete(complete: boolean) {
    this.complete = complete
    if (!complete) this.endMusic(true)
    else this.syncMusic()
  }

  private syncMusic() {
    const ctx = this.context
    if (!ctx || !this.enabled || this.muted || !this.complete || !this.musicBuffer || this.musicSource || ctx.state !== 'running') return
    const source = ctx.createBufferSource(), gain = ctx.createGain()
    source.buffer = this.musicBuffer
    source.loop = true
    gain.gain.setValueAtTime(0, ctx.currentTime)
    gain.gain.linearRampToValueAtTime(.11, ctx.currentTime + .9)
    source.connect(gain)
    gain.connect(this.master!)
    this.musicSource = source
    this.musicGain = gain
    this.track(source, gain)
    source.start()
  }

  private endMusic(fade: boolean) {
    const source = this.musicSource, gain = this.musicGain, ctx = this.context
    this.musicSource = undefined
    this.musicGain = undefined
    if (!source) return
    if (fade && gain && ctx?.state === 'running') {
      const now = ctx.currentTime
      gain.gain.cancelScheduledValues(now)
      gain.gain.setValueAtTime(gain.gain.value, now)
      gain.gain.linearRampToValueAtTime(0, now + .25)
      source.stop(now + .26)
    } else this.stopSource(source)
  }

  play(kind: string) {
    if (this.muted || !this.enabled) return
    const ctx = this.context
    if (!ctx) return
    if (kind === 'ho') {
      const request = ++this.hoRequest, session = this.session
      const start = () => {
        if (request !== this.hoRequest || session !== this.session || this.muted || !this.enabled || !this.hoBuffer || ctx.state !== 'running') return
        if (this.hoSource) this.stopSource(this.hoSource)
        const source = ctx.createBufferSource(), gain = ctx.createGain()
        source.buffer = this.hoBuffer
        gain.gain.value = .82
        source.connect(gain)
        gain.connect(this.master!)
        this.hoSource = source
        this.track(source, gain)
        source.addEventListener('ended', () => { if (this.hoSource === source) this.hoSource = undefined }, { once: true })
        source.start()
      }
      if (this.hoBuffer && ctx.state === 'running') start()
      else void Promise.all([this.preload(), ctx.resume()]).then(start).catch(() => {})
      return
    }
    if (ctx.state !== 'running') return
    const now = ctx.currentTime
    if (kind === 'splat') {
      const duration = .2, buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate)
      const samples = buffer.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length) ** 2
      const noise = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain()
      noise.buffer = buffer
      filter.type = 'lowpass'
      filter.frequency.setValueAtTime(1450, now)
      filter.frequency.exponentialRampToValueAtTime(220, now + duration)
      gain.gain.setValueAtTime(.24, now)
      gain.gain.exponentialRampToValueAtTime(.0001, now + duration)
      noise.connect(filter)
      filter.connect(gain)
      gain.connect(this.master!)
      this.track(noise, filter, gain)
      noise.start(now)
      this.tone(105, now, .16, .11, 'sine')
      return
    }
    const frequencies = [659, 831, 987, 1319]
    frequencies.forEach((frequency, i) => {
      this.tone(frequency, now + i * .07, .6, .018, 'sine')
      this.tone(frequency * 2.76, now + i * .07, .2, .004, 'sine')
    })
  }

  private track(source: AudioScheduledSourceNode, ...nodes: AudioNode[]) {
    this.sources.add(source)
    source.addEventListener('ended', () => {
      this.sources.delete(source)
      source.disconnect()
      for (const node of nodes) node.disconnect()
    }, { once: true })
  }

  private stopSource(source: AudioScheduledSourceNode) {
    try { source.stop() } catch { /* Already ended. */ }
  }

  private tone(frequency: number, start: number, duration: number, volume: number, type: OscillatorType) {
    const ctx = this.context!, oscillator = ctx.createOscillator(), gain = ctx.createGain()
    oscillator.type = type
    oscillator.frequency.setValueAtTime(frequency, start)
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(volume, start + .012)
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration)
    oscillator.connect(gain)
    gain.connect(this.master!)
    this.track(oscillator, gain)
    oscillator.start(start)
    oscillator.stop(start + duration + .02)
  }

  toggle() {
    this.muted = !this.muted
    if (this.muted) this.silence()
    else this.unlock()
  }

  private silence() {
    this.session++
    this.hoRequest++
    this.enabled = false
    this.endMusic(false)
    this.hoSource = undefined
    for (const source of this.sources) this.stopSource(source)
    this.sources.clear()
    this.suspendIfIdle()
  }

  stop() {
    this.complete = false
    this.silence()
  }
}
