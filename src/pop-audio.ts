/** Three original pop sounds, generated locally without audio downloads. */
export function createPopWaveform(kind: number, sampleRate: number): Float32Array {
  const duration = [0.095, 0.16, 0.13][kind] ?? 0.095
  const data = new Float32Array(Math.ceil(sampleRate * duration))
  let phase = 0
  for (let i = 0; i < data.length; i++) {
    const t = i / sampleRate
    const noise = Math.random() * 2 - 1
    const attack = Math.min(1, t / 0.0008)
    if (kind === 0) {
      phase += Math.PI * 2 * (110 + 700 * Math.exp(-t * 110)) / sampleRate
      data[i] = attack * (Math.sin(phase) * Math.exp(-t * 65) * 0.72 + noise * Math.exp(-t * 120) * 0.35)
    } else if (kind === 1) {
      phase += Math.PI * 2 * (55 + 220 * Math.exp(-t * 50)) / sampleRate
      data[i] = attack * (Math.sin(phase) * Math.exp(-t * 37) * 0.78 + noise * Math.exp(-t * 100) * 0.18)
    } else {
      phase += Math.PI * 2 * (150 + 1050 * Math.exp(-t * 90)) / sampleRate
      const crackle = Math.exp(-t * 155) + (t > 0.021 ? Math.exp(-(t - 0.021) * 180) * 0.55 : 0)
      data[i] = attack * (Math.sin(phase) * Math.exp(-t * 60) * 0.46 + noise * crackle * 0.43)
    }
    data[i] *= Math.min(1, (data.length - 1 - i) / (sampleRate * 0.006))
  }
  return data
}

export class PopAudio {
  private context: AudioContext | null = null
  private output: GainNode | null = null
  private buffers: AudioBuffer[] = []
  private voices = new Set<AudioBufferSourceNode>()
  muted = false

  private prepare() {
    if (this.context) return this.context
    const context = new AudioContext()
    const output = context.createGain()
    output.gain.value = this.muted ? 0 : 0.48
    const compressor = context.createDynamicsCompressor()
    compressor.threshold.value = -14
    compressor.knee.value = 12
    compressor.ratio.value = 8
    output.connect(compressor)
    compressor.connect(context.destination)
    this.buffers = [0, 1, 2].map((kind) => {
      const samples = createPopWaveform(kind, context.sampleRate)
      const buffer = context.createBuffer(1, samples.length, context.sampleRate)
      buffer.getChannelData(0).set(samples)
      return buffer
    })
    this.context = context
    this.output = output
    return context
  }

  unlock() {
    try {
      const context = this.prepare()
      if (context.state === 'suspended') void context.resume().catch(() => {})
    } catch {
      // A device without Web Audio can still play the visual experience.
    }
  }

  play() {
    if (this.muted) return
    this.unlock()
    if (!this.context || !this.output) return
    if (this.voices.size >= 10) {
      const oldest = this.voices.values().next().value
      oldest?.stop()
      if (oldest) this.voices.delete(oldest)
    }
    const source = this.context.createBufferSource()
    source.buffer = this.buffers[Math.floor(Math.random() * 3)]!
    source.connect(this.output)
    this.voices.add(source)
    source.onended = () => { this.voices.delete(source); source.disconnect() }
    source.start()
  }

  setMuted(value: boolean) {
    this.muted = value
    if (this.context && this.output) this.output.gain.setTargetAtTime(value ? 0 : 0.48, this.context.currentTime, 0.015)
    if (!value) this.unlock()
  }
}
