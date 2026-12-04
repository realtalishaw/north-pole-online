export class SoundBank {
  constructor() {
    this.ctx = null
    this.enabled = true
    this.musicTimer = null
    this.step = 0
  }
  ensure() {
    if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)()
    if (this.ctx.state === 'suspended') this.ctx.resume()
    return this.ctx
  }
  tone(freq = 440, duration = .1, type = 'square', gain = .05, when = 0) {
    if (!this.enabled) return
    const ctx = this.ensure()
    if (ctx.state === 'suspended') return
    const osc = ctx.createOscillator()
    const vol = ctx.createGain()
    osc.type = type
    osc.frequency.value = freq
    vol.gain.setValueAtTime(0.0001, ctx.currentTime + when)
    vol.gain.exponentialRampToValueAtTime(gain, ctx.currentTime + when + .015)
    vol.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + when + duration)
    osc.connect(vol).connect(ctx.destination)
    osc.start(ctx.currentTime + when)
    osc.stop(ctx.currentTime + when + duration + .03)
  }
  sfx(name) {
    if (!this.enabled) return
    const sounds = {
      coin: [[880,.07,'square'],[1320,.1,'square',.05,.07]],
      step: [[130,.025,'triangle',.018]],
      door: [[240,.1,'sawtooth'],[340,.12,'sawtooth',.04,.08]],
      error: [[140,.16,'sawtooth'],[92,.2,'sawtooth',.05,.09]],
      success: [[523,.1,'square'],[659,.1,'square',.05,.1],[784,.18,'square',.05,.2]],
      jump: [[320,.12,'square'],[540,.11,'square',.04,.06]],
      splash: [[190,.1,'triangle'],[160,.15,'triangle',.035,.07]],
      chop: [[95,.08,'sawtooth',.08]],
      match: [[700,.06,'square'],[940,.08,'square',.05,.05]],
      bell: [[1046,.25,'sine',.08],[1568,.35,'sine',.04,.08]],
      race: [[220,.1,'sawtooth'],[330,.1,'sawtooth',.05,.09],[440,.18,'sawtooth',.05,.18]]
    }
    for (const [f,d,t,g=.05,w=0] of sounds[name] || sounds.bell) this.tone(f,d,t,g,w)
  }
  music() {
    if (!this.enabled || this.musicTimer) return
    this.ensure()
    const melody = [392,440,494,587,494,440,392,330,392,440,494,659,587,494,440,392]
    const bass = [196,196,220,247,196,196,165,196]
    this.musicTimer = setInterval(() => {
      if (!this.enabled) return
      const i = this.step++
      this.tone(melody[i % melody.length], .18, 'square', .018)
      if (i % 2 === 0) this.tone(bass[(i/2) % bass.length], .22, 'triangle', .022)
      if (i % 4 === 0) this.tone(1568, .05, 'sine', .012)
    }, 220)
  }
  toggle() {
    this.enabled = !this.enabled
    if (!this.enabled && this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null }
    if (this.enabled) this.music()
    return this.enabled
  }
}
export const sounds = new SoundBank()
