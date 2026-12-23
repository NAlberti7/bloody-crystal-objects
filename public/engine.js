// One buffer allocation per instance. All sound synthesis takes place in Blood.
export class Organ {
  constructor(module, sampleRate) {
    const wasm = new WebAssembly.Instance(module).exports
    wasm.__wasm_call_ctors?.()
    this.w = wasm
    this.n = wasm.size()
    this.m = wasm.blood_alloc(this.n * 4, 16)
    this.dst = wasm.blood_alloc(8192 * 4, 16)
    if (!this.m || !this.dst) throw new Error('Unable to allocate the organ')
    this.samples = new Float32Array(wasm.memory.buffer, this.dst, 8192)
    wasm.init(this.m, this.n, sampleRate)
  }
  event([action, ...params]) {
    if (action === 'strike' || action === 'release' || action === 'allOff' || action === 'mix' || action === 'keystroke') {
      this.w[action](this.m, this.n, ...params)
    }
  }
  render(frames) {
    this.w.render(this.m, this.n, this.dst, frames * 2)
    return this.samples
  }
  fill(left, right) {
    const samples = this.render(left.length)
    for (let i = 0; i < left.length; i++) {
      left[i] = samples[2 * i]
      right[i] = samples[2 * i + 1]
    }
  }
}
