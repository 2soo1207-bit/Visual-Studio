import assert from 'node:assert/strict'
import { ChristmasAudio } from '../src/christmas/audio.ts'

class Param {
  value = 0
  setValueAtTime(value) { this.value = value }
  linearRampToValueAtTime(value) { this.value = value }
  exponentialRampToValueAtTime(value) { this.value = value }
  cancelScheduledValues() {}
}
class Node extends EventTarget {
  gain = new Param()
  frequency = new Param()
  offset = new Param()
  stopped = false
  started = false
  connections = new Set()
  connect(node) { this.connections.add(node) }
  disconnect(node) { if (node) this.connections.delete(node); else this.connections.clear() }
  start() { this.started = true }
  stop(time) { this.stopTime = time; this.stopped = true; this.dispatchEvent(new Event('ended')) }
}
const contexts = []
class Context {
  state = 'suspended'
  currentTime = 12
  sampleRate = 48000
  destination = {}
  sources = []
  gains = []
  recordings = []
  constructor() { contexts.push(this) }
  resume() { this.state = 'running'; return Promise.resolve() }
  suspend() { this.state = 'suspended'; return Promise.resolve() }
  decodeAudioData(data) { return Promise.resolve({ url: new TextDecoder().decode(data) }) }
  createBufferSource() { const source = new Node(); this.sources.push(source); return source }
  createOscillator() { return this.createBufferSource() }
  createConstantSource() { return new Node() }
  createGain() { const gain = new Node(); this.gains.push(gain); return gain }
  createMediaStreamDestination() {
    const track = { kind: 'audio', stopped: false, stops: 0, stop() { this.stopped = true; this.stops++ } }
    const destination = { stream: { getTracks: () => [track], getAudioTracks: () => [track] } }
    this.recordings.push(destination)
    return destination
  }
  createBiquadFilter() { return new Node() }
  createBuffer(channels, length) { return { getChannelData: () => new Float32Array(length) } }
}
globalThis.AudioContext = Context
const fetches = []
let releaseFetch
let pauseFetch = false
globalThis.fetch = async url => {
  fetches.push(url)
  if (pauseFetch) await new Promise(resolve => { const prior = releaseFetch; releaseFetch = () => { prior?.(); resolve() } })
  return { ok: true, arrayBuffer: async () => new TextEncoder().encode(url).buffer }
}
const settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve() }
const hoSources = ctx => ctx.sources.filter(source => source.buffer?.url?.endsWith('santa-hohoho.mp3'))
const musicSources = ctx => ctx.sources.filter(source => source.buffer?.url?.endsWith('BG.mp3'))

const audio = new ChristmasAudio()
await audio.preload()
const ctx = contexts.at(-1)
assert.deepEqual(fetches, ['/sounds/santa-hohoho.mp3', '/sounds/BG.mp3'])
assert.equal(ctx.state, 'suspended', 'Preloading must not enable playback')
audio.play('ho')
assert.equal(ctx.sources.length, 0)
audio.unlock()
await settle()
audio.play('ho')
audio.play('ho')
assert.equal(hoSources(ctx).length, 2)
assert.equal(hoSources(ctx)[0].stopped, true, 'Repeated HO must stop the previous source')
assert.equal(hoSources(ctx)[1].stopped, false)
audio.setSantaComplete(true)
audio.setSantaComplete(true)
assert.equal(musicSources(ctx).length, 1, 'Completion must not stack music loops')
assert.equal(musicSources(ctx)[0].loop, true)
audio.toggle()
assert.equal(hoSources(ctx)[1].stopped, true)
assert.equal(musicSources(ctx)[0].stopped, true)
assert.equal(ctx.state, 'suspended')
audio.toggle()
await settle()
assert.equal(musicSources(ctx).length, 2, 'Unmute from a user gesture resumes completed Santa music')
audio.setSantaComplete(false)
assert.equal(musicSources(ctx)[1].stopped, true)
assert.ok(musicSources(ctx)[1].stopTime > ctx.currentTime, 'Reset fades music before ending it')
const beforeSplat = ctx.sources.length
audio.play('splat')
assert.equal(ctx.sources.length, beforeSplat + 2, 'Snowball impact uses noise plus a soft low tone')
audio.stop()
assert.equal(ctx.state, 'suspended')
audio.unlock()
await settle()
assert.equal(musicSources(ctx).length, 2, 'Reentry must not resume a previous scene completion')

// All sound families pass through one unchanged-volume master bus.
const master = ctx.gains[0]
assert.equal(master.gain.value, 1)
assert(master.connections.has(ctx.destination), 'Master retains the speaker output')
audio.play('ho')
audio.setSantaComplete(true)
audio.play('splat')
audio.play('magic')
for (const source of ctx.sources.filter(source => source.started && !source.stopped)) {
  const routes = [...source.connections]
  assert(routes.some(node => node.connections.has(master) || [...node.connections].some(next => next.connections.has(master))), 'Every active source routes through master')
}
const recordingA = audio.createRecordingOutput(), recordingB = audio.createRecordingOutput()
const outputA = ctx.recordings.at(-2), outputB = ctx.recordings.at(-1)
assert(master.connections.has(outputA) && master.connections.has(outputB), 'Both recording consumers receive the master mix')
assert(master.connections.has(ctx.destination), 'Recording must retain speaker playback')
audio.toggle()
assert.equal(ctx.state, 'running', 'Muted recording keeps silent audio samples running')
assert(ctx.sources.filter(source => source.started).every(source => source.stopped), 'Mute stops the recorded sources too')
const countWhileMuted = ctx.sources.length
audio.play('ho')
audio.play('splat')
assert.equal(ctx.sources.length, countWhileMuted, 'Muted app must not enqueue recording sounds')
recordingA.release()
recordingA.release()
assert.equal(recordingA.stream.getTracks()[0].stops, 1, 'Release is idempotent')
assert(!master.connections.has(outputA) && master.connections.has(outputB), 'Releasing one output preserves the other')
assert.equal(recordingB.stream.getTracks()[0].stopped, false)
assert.equal(ctx.state, 'running', 'Remaining recording keeps the context running')
recordingB.release()
assert.equal(ctx.state, 'suspended', 'The last output suspends an otherwise silent context')
assert(master.connections.has(ctx.destination), 'Release never disconnects the speaker route')
const mutedRecording = audio.createRecordingOutput()
assert.equal(ctx.state, 'running', 'Recording initially muted still resumes the context')
audio.stop()
assert.equal(ctx.state, 'running', 'Scene stop preserves a recording timeline until its owner releases it')
mutedRecording.release()
await settle()
assert.equal(ctx.state, 'suspended')
audio.toggle()
await settle()
const audibleRecording = audio.createRecordingOutput()
audibleRecording.release()
assert.equal(ctx.state, 'running', 'Releasing a recording must not suspend enabled app playback')
audio.stop()

pauseFetch = true
const delayed = new ChristmasAudio()
delayed.unlock()
delayed.play('ho')
delayed.setSantaComplete(true)
const delayedContext = contexts.at(-1)
delayed.stop()
releaseFetch()
await settle()
assert.equal(delayedContext.sources.length, 0, 'Pending decode must never start sound after view exit')

console.log('PASS Christmas audio: local MP3 preload, exclusive HO, Santa completion music loop, mute/reset, splat, master recording/mute/independent cleanup and canceled pending playback')
